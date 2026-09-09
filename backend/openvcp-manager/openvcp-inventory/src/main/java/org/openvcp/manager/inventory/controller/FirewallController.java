package org.openvcp.manager.inventory.controller;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Per-network firewalls backed by nftables. A single managed set of rules is
 * atomically applied to a dedicated nftables table (inet openvcp); each
 * network owns a subchain that is jumped to from the FORWARD path whenever
 * traffic enters or leaves its bridge interface. Rules are modelled in JSON
 * ({action, protocol, dport, sport, source}) and compiled to nft syntax.
 */
@RestController
@RequestMapping("/api/v1/networks/{name}/firewall")
public class FirewallController {

    private static final Path STATE = Path.of("/etc/openvcp/nft/state.json");
    private static final Path RULESET = Path.of("/etc/openvcp/nft/networks.nft");

    private String sanitize(String name) {
        return name.replaceAll("[^A-Za-z0-9_]", "_");
    }

    private String shell(String... args) throws Exception {
        ProcessBuilder pb = new ProcessBuilder(args);
        pb.redirectErrorStream(true);
        Process p = pb.start();
        StringBuilder out = new StringBuilder();
        try (var r = new BufferedReader(new InputStreamReader(p.getInputStream(), StandardCharsets.UTF_8))) {
            String line;
            while ((line = r.readLine()) != null) {
                out.append(line).append('\n');
            }
        }
        int rc = p.waitFor();
        if (rc != 0) {
            throw new IllegalArgumentException("command failed (" + String.join(" ", args) + "): " + out);
        }
        return out.toString().trim();
    }

    /** Returns the current firewall rules of a network. */
    @GetMapping
    public Map<String, Object> get(@PathVariable("name") String name) {
        Map<String, Object> state = readState();
        Object net = state.get(name);
        if (net instanceof Map) {
            @SuppressWarnings("unchecked")
            Map<String, Object> m = (Map<String, Object>) net;
            m.put("name", name);
            return m;
        }
        return Map.of(
            "name", name,
            "enabled", false,
            "defaultPolicy", "accept",
            "rules", List.of()
        );
    }

    /** Applies (or resets) the firewall for a network. */
    @PutMapping
    public Map<String, Object> apply(@PathVariable("name") String name,
                                     @RequestBody Map<String, Object> body) throws Exception {
        boolean enabled = body.get("enabled") == null || Boolean.TRUE.equals(body.get("enabled"));
        String policy = body.get("defaultPolicy") == null ? "drop" : body.get("defaultPolicy").toString();
        if (!policy.equals("accept") && !policy.equals("drop") && !policy.equals("reject")) {
            throw new IllegalArgumentException("Invalid default policy: " + policy);
        }
        @SuppressWarnings("unchecked")
        List<Map<String, Object>> rules = body.get("rules") == null
            ? new ArrayList<>() : (List<Map<String, Object>>) body.get("rules");

        Map<String, Object> state = readState();
        Map<String, Object> net = new LinkedHashMap<>();
        net.put("enabled", enabled);
        net.put("defaultPolicy", policy);
        net.put("rules", rules);
        state.put(name, net);
        state.put("_updated", String.valueOf(System.currentTimeMillis()));
        Files.createDirectories(STATE.getParent());
        Files.writeString(STATE, new com.fasterxml.jackson.databind.ObjectMapper().writerWithDefaultPrettyPrinter()
            .writeValueAsString(state));

        applyRuleset(state);
        return Map.of("message", enabled ? "Firewall applied" : "Firewall removed");
    }

    /** Removes the network's firewall entirely. */
    @DeleteMapping
    public Map<String, Object> remove(@PathVariable("name") String name) throws Exception {
        Map<String, Object> state = readState();
        state.remove(name);
        state.put("_updated", String.valueOf(System.currentTimeMillis()));
        Files.writeString(STATE, new com.fasterxml.jackson.databind.ObjectMapper()
            .writeValueAsString(state));
        applyRuleset(state);
        return Map.of("message", "Firewall removed");
    }

    /** Rebuilds the nftables ruleset from state and applies it atomically. */
    private void applyRuleset(Map<String, Object> state) throws Exception {
        // Ensure the managed table exists and start from a clean slate.
        try {
            shell("nft", "add", "table", "inet", "openvcp");
        } catch (IllegalArgumentException ignored) {
            // table already exists - fine
        }
        shell("nft", "flush", "table", "inet", "openvcp");

        StringBuilder script = new StringBuilder();
        script.append("table inet openvcp {\n");
        script.append("  chain forward {\n");
        script.append("    type filter hook forward priority filter; policy accept;\n");
        for (Map.Entry<String, Object> entry : state.entrySet()) {
            if (entry.getKey().startsWith("_")) {
                continue;
            }
            if (!(entry.getValue() instanceof Map)) {
                continue;
            }
            @SuppressWarnings("unchecked")
            Map<String, Object> net = (Map<String, Object>) entry.getValue();
            if (!Boolean.TRUE.equals(net.get("enabled"))) {
                continue;
            }
            String safe = sanitize(entry.getKey());
            script.append("    iifname \"").append(entry.getKey()).append("\" jump fw_").append(safe).append("\n");
            script.append("    oifname \"").append(entry.getKey()).append("\" jump fw_").append(safe).append("\n");
        }
        script.append("  }\n");

        for (Map.Entry<String, Object> entry : state.entrySet()) {
            if (entry.getKey().startsWith("_") || !(entry.getValue() instanceof Map)) {
                continue;
            }
            String safe = sanitize(entry.getKey());
            @SuppressWarnings("unchecked")
            Map<String, Object> net = (Map<String, Object>) entry.getValue();
            String policy = String.valueOf(net.getOrDefault("defaultPolicy", "drop"));
            if (!policy.equals("accept") && !policy.equals("drop") && !policy.equals("reject")) {
                policy = "drop";
            }

            // fw_* chains are regular chains (no hook) - they cannot have a policy statement.
            // Instead we add a final verdict rule matching the default policy.
            script.append("  chain fw_").append(safe).append(" {\n");
            Object rawRules = net.get("rules");
            if (rawRules instanceof List) {
                for (Object r : (List<?>) rawRules) {
                    if (!(r instanceof Map)) {
                        continue;
                    }
                    @SuppressWarnings("unchecked")
                    Map<String, Object> rule = (Map<String, Object>) r;
                    script.append(compileRule(rule));
                }
            }
            if (policy.equals("reject")) {
                script.append("    reject;\n");
            } else if (policy.equals("drop")) {
                script.append("    drop;\n");
            }
            // policy accept -> fall through (implicit accept)
            script.append("  }\n");
        }
        script.append("}\n");

        Files.createDirectories(RULESET.getParent());
        Files.writeString(RULESET, script.toString());
        try {
            shell("nft", "-f", RULESET.toString());
        } catch (IllegalArgumentException ex) {
            throw new IllegalArgumentException("nftables rejected the ruleset: " + ex.getMessage());
        }
    }

    /** Compiles a rule into nft syntax: criteria first, verdict last. */
    private String compileRule(Map<String, Object> rule) {
        String action = String.valueOf(rule.getOrDefault("action", "accept"));
        if (!action.equals("accept") && !action.equals("drop") && !action.equals("reject")) {
            action = "accept";
        }
        StringBuilder crit = new StringBuilder();
        String proto = rule.get("protocol") == null ? "" : rule.get("protocol").toString();
        if (proto.equalsIgnoreCase("tcp") || proto.equalsIgnoreCase("udp")) {
            // protocol prefix is attached to the port match, not to ip saddr
            // we'll emit port match later with the right proto
        } else if (proto.equalsIgnoreCase("icmp")) {
            crit.append("meta l4proto icmp ");
        } else if (proto.equalsIgnoreCase("icmpv6")) {
            crit.append("meta l4proto icmpv6 ");
        }
        if (rule.get("source") != null) {
            crit.append("ip saddr ").append(rule.get("source")).append(" ");
        }
        if (rule.get("dport") != null) {
            if (proto.equalsIgnoreCase("udp")) {
                crit.append("udp dport ").append(rule.get("dport")).append(" ");
            } else {
                crit.append("tcp dport ").append(rule.get("dport")).append(" ");
            }
        }
        if (rule.get("sport") != null) {
            if (proto.equalsIgnoreCase("udp")) {
                crit.append("udp sport ").append(rule.get("sport")).append(" ");
            } else {
                crit.append("tcp sport ").append(rule.get("sport")).append(" ");
            }
        }
        StringBuilder r = new StringBuilder("    ").append(crit.toString().trim());
        if (r.charAt(r.length() - 1) != ' ') {
            r.append(' ');
        }
        r.append(action);
        if (rule.get("comment") != null && !rule.get("comment").toString().isBlank()) {
            r.append(" comment \"").append(rule.get("comment")).append("\"");
        }
        r.append(";\n");
        return r.toString();
    }

    private Map<String, Object> readState() {
        try {
            byte[] bytes = Files.readAllBytes(STATE);
            return new com.fasterxml.jackson.databind.ObjectMapper().readValue(bytes, Map.class);
        } catch (Exception ignored) {
            Map<String, Object> empty = new LinkedHashMap<>();
            empty.put("_created", String.valueOf(System.currentTimeMillis()));
            return empty;
        }
    }

    @ExceptionHandler(IllegalArgumentException.class)
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    public Map<String, String> handleBadRequest(IllegalArgumentException ex) {
        return Map.of("detail", ex.getMessage());
    }
}