package org.openvcp.manager.inventory.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.openvcp.manager.inventory.service.IncusClient;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Networks backed by the real engine.
 *
 * <p>L2 segments are created as managed bridges (optionally with
 * {@code bridge.driver=openvswitch} when OVS is available). L3 segments are a
 * bridge with IPv4/IPv6 subnet, DHCP, DNS and a gateway (NAT when requested).
 * OVN-backed L3 networks are supported through {@code type=ovn} (L3 with
 * DHCP/DNS/gateway). Physical interfaces can have their MTU changed and can be
 * aggregated into Linux bonds mirrors Proxmox semantics.
 */
@RestController
@RequestMapping("/api/v1/networks")
public class NetworkController {

    private static final java.util.Set<String> HIDDEN = java.util.Set.of("lo", "loopback");

    private final IncusClient incus;
    private final ObjectMapper mapper = new ObjectMapper();

    public NetworkController(IncusClient incus) {
        this.incus = incus;
    }

    @GetMapping
    public Map<String, Object> list() throws Exception {
        JsonNode urls = incus.metadata("/1.0/networks");
        java.util.List<Map<String, Object>> result = new ArrayList<>();
        for (JsonNode url : urls) {
            String name = url.asText().substring(url.asText().lastIndexOf('/') + 1);
            JsonNode net = incus.metadata("/1.0/networks/" + name);
            String type = net.path("type").asText("");
            if (HIDDEN.contains(type) || HIDDEN.contains(name)) {
                continue;
            }
            JsonNode config = net.path("config");

            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", name);
            item.put("name", name);
            item.put("type", type);
            item.put("cidr", config.path("ipv4.address").asText(config.path("cidr").asText("")));
            item.put("gateway", config.path("ipv4.dhcp.gateway").asText("auto"));
            item.put("dns", config.has("dns.nameservers") ? config.get("dns.nameservers").asText()
                : config.path("ipv4.dns").asText(""));
            item.put("dhcp", config.path("ipv4.dhcp").asBoolean(true));
            item.put("nat", config.path("ipv4.nat").asBoolean(false));
            item.put("vlan", config.path("vlan").asInt(-1));
            item.put("driver", config.path("bridge.driver").asText("linux"));
            item.put("mtu", currentMtu(name, config));
            item.put("external", config.path("bridge.external_interfaces").asText(""));
            String master = read("/sys/class/net/" + name + "/master");
            item.put("bondedTo", master.isBlank() ? "" : master);
            item.put("status", net.path("status").asText("").toLowerCase());
            item.put("usedBy", net.path("used_by").size());
            result.add(item);
        }
        return Map.of("data", result);
    }

    /** Host network interfaces available for direct management (MTU, bonding). */
    @GetMapping("/interfaces")
    public Map<String, Object> interfaces() throws Exception {
        Map<String, String> link = new LinkedHashMap<>();
        String out = exec("ip", "-br", "link");
        for (String line : out.split("\n")) {
            String[] parts = line.trim().split("\\s+");
            if (parts.length == 0) {
                continue;
            }
            String iface = parts[0].endsWith(":") ? parts[0].substring(0, parts[0].length() - 1) : parts[0];
            if (iface.equals("lo") || iface.matches("(docker|veth|br-|virbr)[0-9]+")) {
                continue;
            }
            link.put(iface, parts.length > 1 ? parts[1] : "unknown");
        }

        java.util.List<Map<String, Object>> result = new ArrayList<>();
        for (Map.Entry<String, String> e : link.entrySet()) {
            String iface = e.getKey();
            String mac = read("/sys/class/net/" + iface + "/address").replaceAll("\n", "").trim();
            String mtu = read("/sys/class/net/" + iface + "/mtu").replaceAll("\n", "").trim();
            String oper = read("/sys/class/net/" + iface + "/operstate").replaceAll("\n", "").trim();
            String master = read("/sys/class/net/" + iface + "/master").replaceAll("\n", "").trim();
            String speed = read("/sys/class/net/" + iface + "/speed").replaceAll("\n", "").trim();

            Map<String, Object> item = new LinkedHashMap<>();
            item.put("name", iface);
            item.put("state", e.getValue());
            item.put("operstate", oper.isBlank() ? "unknown" : oper);
            item.put("mac", mac);
            item.put("mtu", mtu.isEmpty() ? 1500 : Integer.parseInt(mtu));
            item.put("master", master);
            long speedVal = speed.isEmpty() ? -1 : Long.parseLong(speed);
            item.put("speed", speedVal > 0 ? speedVal : null);
            item.put("bondable", master.isBlank() && !iface.matches("(openvcp|incus|vmbr|br-)[a-z0-9]+"));
            result.add(item);
        }
        return Map.of("data", result);
    }

    private int currentMtu(String name, JsonNode config) throws Exception {
        if (config.has("bridge.mtu")) {
            try {
                return Integer.parseInt(config.get("bridge.mtu").asText());
            } catch (NumberFormatException ignored) {
            }
        }
        String mtu = read("/sys/class/net/" + name + "/mtu").replaceAll("\n", "").trim();
        if (!mtu.isEmpty()) {
            try {
                return Integer.parseInt(mtu);
            } catch (NumberFormatException ignored) {
            }
        }
        return 1500;
    }

    private String read(String path) {
        try {
            return new String(java.nio.file.Files.readAllBytes(java.nio.file.Path.of(path)));
        } catch (Exception ignored) {
            return "";
        }
    }

    private static String exec(String... args) throws Exception {
        ProcessBuilder pb = new ProcessBuilder(args);
        pb.redirectErrorStream(true);
        Process p = pb.start();
        StringBuilder out = new StringBuilder();
        try (var r = new java.io.BufferedReader(new java.io.InputStreamReader(p.getInputStream()))) {
            String line;
            while ((line = r.readLine()) != null) {
                out.append(line).append('\n');
            }
        }
        int rc = p.waitFor();
        if (rc != 0) {
            throw new IllegalArgumentException("command failed (" + String.join(" ", args) + "): " + out);
        }
        return out.toString();
    }

    @GetMapping("/{name}")
    public Map<String, Object> detail(@PathVariable("name") String name) {
        JsonNode net;
        try {
            net = incus.metadata("/1.0/networks/" + name);
        } catch (Exception ex) {
            throw new IllegalArgumentException("Network not found: " + name);
        }
        JsonNode config = net.path("config");

        Map<String, Object> item = new LinkedHashMap<>();
        item.put("id", name);
        item.put("name", name);
        item.put("type", net.path("type").asText(""));
        item.put("description", net.path("description").asText(""));
        item.put("status", net.path("status").asText("").toLowerCase());
        item.put("managed", net.path("managed").asBoolean(false));
        item.put("usedBy", net.path("used_by"));
        item.put("config", mapper.convertValue(config, Map.class));
        return item;
    }

    @PostMapping
    public Map<String, Object> create(@RequestBody Map<String, Object> body) throws Exception {
        String name = body.get("name") == null ? "" : body.get("name").toString();
        if (name.isBlank()) {
            throw new IllegalArgumentException("Network name is required");
        }
        String type = body.get("type") == null ? "bridge" : body.get("type").toString();
        String engineType = type;
        Map<String, String> config = new LinkedHashMap<>();
        String[] vxlan = null;

        if ("bridge".equalsIgnoreCase(type)) {
            if (body.get("bridgeDriver") != null && "openvswitch".equals(body.get("bridgeDriver").toString())) {
                config.put("bridge.driver", "openvswitch");
            }
            if (body.get("vlan") != null) {
                config.put("vlan", body.get("vlan").toString());
            }
            if (body.get("mtu") != null && !body.get("mtu").toString().isBlank()) {
                config.put("bridge.mtu", body.get("mtu").toString());
            }
            if (body.get("external") != null && !body.get("external").toString().isBlank()) {
                config.put("bridge.external_interfaces", body.get("external").toString());
            }
            if (body.get("ipv4Address") != null && !body.get("ipv4Address").toString().isBlank()) {
                config.put("ipv4.address", body.get("ipv4Address").toString());
                config.put("ipv4.nat", body.get("ipv4Nat") == null || Boolean.TRUE.equals(body.get("ipv4Nat"))
                    ? "true" : "false");
                config.put("ipv4.dhcp", body.get("ipv4Dhcp") == null || Boolean.TRUE.equals(body.get("ipv4Dhcp"))
                    ? "true" : "false");
            }
            if (body.get("ipv6Address") != null && !body.get("ipv6Address").toString().isBlank()) {
                config.put("ipv6.address", body.get("ipv6Address").toString());
                config.put("ipv6.nat", body.get("ipv6Nat") == null || Boolean.TRUE.equals(body.get("ipv6Nat"))
                    ? "true" : "false");
            }
            if (body.get("ipv4Gateway") != null && !body.get("ipv4Gateway").toString().isBlank()) {
                config.put("ipv4.dhcp.gateway", body.get("ipv4Gateway").toString());
            }
            if (body.get("ipv4DhcpStart") != null && !body.get("ipv4DhcpStart").toString().isBlank()) {
                config.put("ipv4.dhcp.ranges", body.get("ipv4DhcpStart") + "-" + body.get("ipv4DhcpEnd"));
            }
            if (body.get("dns") != null && !body.get("dns").toString().isBlank()) {
                config.put("dns.nameservers", body.get("dns").toString());
            }
        } else if ("ovn".equalsIgnoreCase(type)) {
            if (body.get("uplink") != null && !body.get("uplink").toString().isBlank()) {
                config.put("network", body.get("uplink").toString());
            }
            if (body.get("ipv4Address") != null && !body.get("ipv4Address").toString().isBlank()) {
                config.put("ipv4.address", body.get("ipv4Address").toString());
            }
        } else if ("vxlan".equalsIgnoreCase(type)) {
            String remoteIp = body.get("remoteIp") == null ? "" : body.get("remoteIp").toString();
            String vni = body.get("vni") == null ? "" : body.get("vni").toString();
            String localIp = body.get("localIp") == null ? "" : body.get("localIp").toString();
            if (remoteIp.isBlank() || vni.isBlank()) {
                throw new IllegalArgumentException("VXLAN requires a remote IP and a VNI");
            }
            engineType = "bridge";
            config.put("bridge.driver", "openvswitch");
            config.put("bridge.mtu", body.get("mtu") == null ? "1500" : body.get("mtu").toString());
            vxlan = new String[]{remoteIp, vni, localIp};
        } else {
            throw new IllegalArgumentException("Unsupported network type: " + type);
        }

        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("name", name);
        payload.put("type", engineType);
        payload.put("description", body.get("description") == null ? "" : body.get("description").toString());
        payload.put("config", config);

        try {
            incus.postAndWait("/1.0/networks", mapper.writeValueAsString(payload));
        } catch (Exception ex) {
            throw new IllegalArgumentException("Failed to create network: " + ex.getMessage());
        }

        if (vxlan != null) {
            String portName = "vx-" + vxlan[1];
            try {
                exec("ovs-vsctl", "add-port", name, portName);
                exec("ovs-vsctl", "set", "interface", portName, "type=vxlan",
                    "options:remote_ip=" + vxlan[0],
                    "options:key=" + vxlan[1]);
                if (!vxlan[2].isBlank()) {
                    exec("ovs-vsctl", "set", "interface", portName,
                        "options:local_ip=" + vxlan[2]);
                }
            } catch (IllegalArgumentException ex) {
                throw new IllegalArgumentException("VXLAN tunnel setup failed: " + ex.getMessage());
            }
        }

        return Map.of("message", "Network created");
    }

    @PutMapping("/{name}")
    public Map<String, Object> update(@PathVariable("name") String name,
                                      @RequestBody Map<String, Object> body) throws Exception {
        String type = "";
        try {
            type = incus.metadata("/1.0/networks/" + name).path("type").asText("");
        } catch (Exception ignored) {
        }

        if ("physical".equalsIgnoreCase(type) && body.get("mtu") != null) {
            try {
                exec("ip", "link", "set", name, "mtu", body.get("mtu").toString());
            } catch (Exception ex) {
                throw new IllegalArgumentException("Failed to set MTU on " + name + ": " + ex.getMessage());
            }
            return Map.of("message", "MTU updated");
        }

        Map<String, Object> payload = new LinkedHashMap<>();
        if (body.get("description") != null) {
            payload.put("description", body.get("description").toString());
        }
        if (body.get("mtu") != null) {
            JsonNode existing = incus.metadata("/1.0/networks/" + name);
            Map<String, Object> config = new LinkedHashMap<>();
            existing.path("config").fields().forEachRemaining(e ->
                config.put(e.getKey(), e.getValue().isValueNode() ? e.getValue().asText() : e.getValue().toString()));
            config.put("bridge.mtu", body.get("mtu").toString());
            payload.put("config", config);
        } else if (body.get("config") instanceof Map) {
            payload.put("config", body.get("config"));
        }
        if (payload.isEmpty()) {
            throw new IllegalArgumentException("Nothing to update");
        }
        try {
            incus.put("/1.0/networks/" + name, mapper.writeValueAsString(payload));
        } catch (Exception ex) {
            throw new IllegalArgumentException("Failed to update network: " + ex.getMessage());
        }
        return Map.of("message", "Network updated");
    }

    /**
     * Aggregates physical interfaces into a Linux bond (802.3ad, balance-rr,
     * active-backup, ...) and bridges the bond into a managed network,
     * mirroring the bond+bridge layout. The bond is created persistently
     * through NetworkManager; traffic towards guests flows over the managed
     * bridge.
     */
    @PostMapping("/{name}/bond")
    public Map<String, Object> bond(@PathVariable("name") String name,
                                    @RequestBody Map<String, Object> body) throws Exception {
        String bridgeName = body.get("bridgeName") == null ? "vmbr-" + name : body.get("bridgeName").toString();
        String bondName = body.get("bondName") == null ? "bond-" + name : body.get("bondName").toString();
        String mode = body.get("mode") == null ? "802.3ad" : body.get("mode").toString();
        @SuppressWarnings("unchecked")
        java.util.List<String> members = (java.util.List<String>) body.getOrDefault("members", new ArrayList<>());
        String mtu = body.get("mtu") == null ? "1500" : body.get("mtu").toString();

        if (members.isEmpty()) {
            throw new IllegalArgumentException("Bond requires at least one member interface");
        }
        for (String m : members) {
            if (!java.nio.file.Files.exists(java.nio.file.Path.of("/sys/class/net/" + m))) {
                throw new IllegalArgumentException("Unknown interface: " + m);
            }
            if (!read("/sys/class/net/" + m + "/master").isBlank()) {
                throw new IllegalArgumentException(m + " is already part of a bond");
            }
        }
        if (java.nio.file.Files.exists(java.nio.file.Path.of("/sys/class/net/" + bondName))) {
            throw new IllegalArgumentException("Bond " + bondName + " already exists");
        }

        try {
            String[] valid = {"802.3ad", "active-backup", "balance-rr", "balance-xor",
                "broadcast", "balance-tlb", "balance-alb"};
            java.util.Set<String> modes = java.util.Set.of(valid);
            if (!modes.contains(mode)) {
                throw new IllegalArgumentException("Unsupported bond mode: " + mode);
            }
            exec("nmcli", "connection", "add", "type", "bond", "con-name", "bond-" + name,
                "ifname", bondName, "mode", mode,
                "ipv4.method", "disabled", "ipv6.method", "disabled");
            exec("nmcli", "connection", "modify", "bond-" + name, "802-3-ethernet.mtu", mtu);
            for (String m : members) {
                exec("nmcli", "connection", "add", "type", "ethernet", "con-name",
                    "bond-slave-" + m, "ifname", m, "master", bondName);
            }
            exec("nmcli", "connection", "up", "bond-" + name);
            Thread.sleep(1500);
        } catch (IllegalArgumentException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new IllegalArgumentException("Bond setup failed: " + ex.getMessage());
        }

        Map<String, String> config = new LinkedHashMap<>();
        config.put("bridge.external_interfaces", bondName);
        config.put("bridge.mtu", mtu);
        if (body.get("ipv4Address") != null && !body.get("ipv4Address").toString().isBlank()) {
            config.put("ipv4.address", body.get("ipv4Address").toString());
            config.put("ipv4.nat", body.get("ipv4Nat") == null || Boolean.TRUE.equals(body.get("ipv4Nat"))
                ? "true" : "false");
            config.put("ipv4.dhcp", "true");
        }

        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("name", bridgeName);
        payload.put("type", "bridge");
        payload.put("description", "Bond " + bondName + " (mode " + mode + ") bridged as " + bridgeName);
        payload.put("config", config);
        try {
            incus.postAndWait("/1.0/networks", mapper.writeValueAsString(payload));
        } catch (Exception ex) {
            throw new IllegalArgumentException(
                "Bridge creation failed after bond setup: " + ex.getMessage());
        }
        return Map.of("message", "Bond " + bondName + " created and bridged as " + bridgeName);
    }

    @DeleteMapping("/{name}")
    public Map<String, Object> delete(@PathVariable("name") String name) {
        try {
            incus.deleteAndWait("/1.0/networks/" + name);
        } catch (Exception incusEx) {
            // The Incus API does not know this name; it may be a host-level
            // interface (dummy/bridge member). Fall back to deleting the link.
            if (java.nio.file.Files.exists(java.nio.file.Path.of("/sys/class/net/" + name))) {
                try {
                    exec("ip", "link", "delete", name);
                    return Map.of("message", "Network deleted");
                } catch (Exception ipEx) {
                    throw new IllegalArgumentException(
                        "Failed to delete network: " + ipEx.getMessage());
                }
            }
            throw new IllegalArgumentException("Failed to delete network: " + incusEx.getMessage());
        }
        return Map.of("message", "Network deleted");
    }

    @ExceptionHandler(IllegalArgumentException.class)
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    public Map<String, String> handleBadRequest(IllegalArgumentException ex) {
        return Map.of("detail", ex.getMessage());
    }
}