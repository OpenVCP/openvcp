package org.openvcp.manager.inventory.controller;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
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
import java.util.regex.Pattern;

/**
 * L3/BGP/EVPN routing configuration managed through FRR. Enabling the routing
 * service turns the bgpd daemon on and writes a dedicated managed config that
 * is included from /etc/frr/frr.conf; disabling it reverts both. The applied
 * state is mirrored in /etc/frr/openvcp-state.json so the UI always reflects
 * what is actually configured.
 */
@RestController
@RequestMapping("/api/v1/routing")
public class RoutingController {

    private static final Path DAEMONS = Path.of("/etc/frr/daemons");
    private static final Path FRR_CONF = Path.of("/etc/frr/frr.conf");
    private static final Path OPENVCP_CONF = Path.of("/etc/frr/openvcp.conf");
    private static final Path STATE = Path.of("/etc/frr/openvcp-state.json");
    private static final Pattern IPV4 = Pattern.compile(
        "^(25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)(\\.(25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)){3}$");

    private String exec(String... args) throws Exception {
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

    private String read(Path path) {
        try {
            return Files.readString(path);
        } catch (Exception ignored) {
            return "";
        }
    }

    private void write(Path path, String content) throws Exception {
        Files.createDirectories(path.getParent());
        Files.writeString(path, content);
    }

    /** Returns the current routing state plus live FRR status. */
    @GetMapping
    public Map<String, Object> get() throws Exception {
        Map<String, Object> state = readState();
        String bgpd = execState("systemctl", "is-active", "frr");
        state.put("frrActive", bgpd);
        if ("active".equals(bgpd) && Boolean.TRUE.equals(state.get("enabled"))) {
            try {
                String summary = exec("vtysh", "-c", "show bgp summary");
                state.put("summary", summary.length() > 1500 ? summary.substring(0, 1500) : summary);
            } catch (Exception ignored) {
                // vtysh may not be initialised yet; no summary is fine.
            }
        }
        return state;
    }

    /** Applies (or disables) the routing configuration and restarts FRR. */
    @PutMapping
    public Map<String, Object> apply(@RequestBody Map<String, Object> body) throws Exception {
        boolean enabled = body.get("enabled") == null || Boolean.TRUE.equals(body.get("enabled"));
        if (!enabled) {
            disableRouting();
            return Map.of("message", "Routing disabled", "enabled", false);
        }

        long asn = body.get("asn") == null ? 0 : Long.parseLong(body.get("asn").toString());
        if (asn < 1 || asn > 4294967294L) {
            throw new IllegalArgumentException("Invalid ASN: " + asn);
        }
        String routerId = body.get("routerId") == null ? "10.124.0.1" : body.get("routerId").toString();
        if (!IPV4.matcher(routerId).matches()) {
            throw new IllegalArgumentException("Invalid router-id: " + routerId);
        }
        boolean evpn = body.get("evpn") == null || Boolean.TRUE.equals(body.get("evpn"));

        @SuppressWarnings("unchecked")
        List<Map<String, Object>> peers = body.get("peers") == null
            ? new ArrayList<>() : (List<Map<String, Object>>) body.get("peers");
        List<Map<String, Object>> normalized = new ArrayList<>();
        for (Map<String, Object> p : peers) {
            String address = p.get("address") == null ? "" : p.get("address").toString();
            long peerAsn = p.get("asn") == null ? 0 : Long.parseLong(p.get("asn").toString());
            if (!IPV4.matcher(address).matches() || peerAsn < 1 || peerAsn > 4294967294L) {
                throw new IllegalArgumentException("Invalid BGP peer: " + address + " (asn " + peerAsn + ")");
            }
            Map<String, Object> peer = new LinkedHashMap<>();
            peer.put("address", address);
            peer.put("asn", peerAsn);
            if (p.get("multihop") != null && Boolean.TRUE.equals(p.get("multihop"))) {
                peer.put("multihop", true);
            }
            normalized.add(peer);
        }

        enableDaemon();
        String bgpConfig = renderConfig(asn, routerId, evpn, normalized);
        includeConfig(bgpConfig);

        Map<String, Object> state = new LinkedHashMap<>();
        state.put("enabled", true);
        state.put("asn", asn);
        state.put("routerId", routerId);
        state.put("evpn", evpn);
        state.put("peers", normalized);
        state.put("_updated", String.valueOf(System.currentTimeMillis()));
        write(STATE, new com.fasterxml.jackson.databind.ObjectMapper().writerWithDefaultPrettyPrinter()
            .writeValueAsString(state));

        restartFrr();
        return Map.of("message", "Routing applied", "enabled", true, "asn", asn, "routerId", routerId);
    }

    /** Disables routing: bgpd is turned off and the managed config is cleared. */
    @DeleteMapping
    public Map<String, Object> disable() throws Exception {
        disableRouting();
        return Map.of("message", "Routing disabled", "enabled", false);
    }

    private void disableRouting() throws Exception {
        disableDaemon();
        includeConfig("");
        write(OPENVCP_CONF, "! OpenVCP managed configuration is disabled\n");
        Map<String, Object> state = readState();
        state.put("enabled", false);
        state.put("_updated", String.valueOf(System.currentTimeMillis()));
        write(STATE, new com.fasterxml.jackson.databind.ObjectMapper().writerWithDefaultPrettyPrinter()
            .writeValueAsString(state));
        restartFrr();
    }

    private void enableDaemon() throws Exception {
        flipBgpd("yes");
    }

    private void disableDaemon() throws Exception {
        flipBgpd("no");
    }

    private void flipBgpd(String value) throws Exception {
        List<String> lines = new ArrayList<>(Files.readAllLines(DAEMONS));
        boolean found = false;
        for (int i = 0; i < lines.size(); i++) {
            String t = lines.get(i).trim();
            if (t.startsWith("bgpd=")) {
                lines.set(i, "bgpd=" + value);
                found = true;
                break;
            }
        }
        if (!found) {
            lines.add("bgpd=" + value);
        }
        write(DAEMONS, String.join("\n", lines) + "\n");
    }

    private void includeConfig(String bgpConfig) throws Exception {
        // FRR integrated mode (frr.conf) does not support 'include'.
        // We rewrite frr.conf keeping the hostname and replacing any managed
        // OpenVCP section with the current config.
        String frrConf = read(FRR_CONF);
        // Remove any existing OpenVCP managed block
        String cleaned = frrConf.replaceAll("(?s)! OpenVCP managed routing.*", "");
        // Also remove the include line if present
        cleaned = cleaned.replaceAll("(?m)^include /etc/frr/openvcp\\.conf\\s*$", "");
        // Ensure trailing newline
        if (!cleaned.endsWith("\n")) {
            cleaned += "\n";
        }
        // Append managed block
        cleaned += "\n! OpenVCP managed routing configuration\n";
        cleaned += "! Modifications are overwritten by the OpenVCP manager.\n";
        cleaned += bgpConfig;
        write(FRR_CONF, cleaned);
    }

    private String renderConfig(long asn, String routerId, boolean evpn,
                                List<Map<String, Object>> peers) {
        StringBuilder c = new StringBuilder();
        c.append("! OpenVCP managed routing configuration\n");
        c.append("! Modifications are overwritten by the OpenVCP manager.\n");
        c.append("router bgp ").append(asn).append("\n");
        c.append(" bgp router-id ").append(routerId).append("\n");
        for (Map<String, Object> p : peers) {
            c.append(" neighbor ").append(p.get("address"))
                .append(" remote-as ").append(p.get("asn")).append("\n");
            if (Boolean.TRUE.equals(p.get("multihop"))) {
                c.append(" neighbor ").append(p.get("address")).append(" ebgp-multihop 2\n");
            }
        }
        c.append(" !\n");
        c.append(" address-family ipv4 unicast\n");
        for (Map<String, Object> p : peers) {
            c.append("  neighbor ").append(p.get("address")).append(" activate\n");
        }
        c.append(" exit-address-family\n");
        if (evpn) {
            c.append(" !\n");
            c.append(" address-family l2vpn evpn\n");
            for (Map<String, Object> p : peers) {
                c.append("  neighbor ").append(p.get("address")).append(" activate\n");
            }
            c.append("  advertise-all-vni\n");
            c.append(" exit-address-family\n");
        }
        return c.toString();
    }

    private void restartFrr() throws Exception {
        String out = exec("systemctl", "restart", "frr");
        if (out.startsWith("ERROR")) {
            throw new IllegalArgumentException("FRR restart failed: " + out);
        }
    }

    private String execState(String... args) {
        try {
            return exec(args);
        } catch (Exception ignored) {
            return "unknown";
        }
    }

    private Map<String, Object> readState() {
        try {
            byte[] bytes = Files.readAllBytes(STATE);
            return new com.fasterxml.jackson.databind.ObjectMapper().readValue(bytes, Map.class);
        } catch (Exception ignored) {
            Map<String, Object> empty = new LinkedHashMap<>();
            empty.put("enabled", false);
            empty.put("asn", null);
            empty.put("routerId", null);
            empty.put("evpn", true);
            empty.put("peers", List.of());
            return empty;
        }
    }

    @ExceptionHandler(IllegalArgumentException.class)
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    public Map<String, String> handleBadRequest(IllegalArgumentException ex) {
        return Map.of("detail", ex.getMessage());
    }
}