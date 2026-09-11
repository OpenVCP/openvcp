package org.openvcp.manager.inventory.controller;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * OpenVCP platform services (systemd units). Storage backends (ZFS, NFS,
 * Ceph) and Open vSwitch are exposed as first-class system services named
 * openvcp-*, managed through systemctl.
 */
@RestController
@RequestMapping("/api/v1/services")
public class ServicesController {

    private static final Map<String, String> SERVICES = new LinkedHashMap<>();

    static {
        SERVICES.put("openvcp-ovs.service", "Open vSwitch (OVS) networking");
        SERVICES.put("openvcp-zfs.service", "ZFS storage backend");
        SERVICES.put("openvcp-nfs.service", "NFS storage backend");
        SERVICES.put("openvcp-ceph.service", "Ceph storage backend");
        SERVICES.put("openvcp-manager.service", "OpenVCP Manager (control plane)");
        SERVICES.put("openvcp-agent.service", "OpenVCP Agent (compute)");
        SERVICES.put("openvcp-frr.service", "BGP / EVPN / L3 routing (FRR)");
        SERVICES.put("openvcp-nftables.service", "Firewall (nftables)");
    }

    private static final Set<String> ACTIONS = Set.of(
        "start", "stop", "restart", "enable", "disable", "reload");

    private String systemctl(String... args) throws Exception {
        ProcessBuilder pb = new ProcessBuilder(args);
        pb.redirectErrorStream(true);
        Process p = pb.start();
        StringBuilder out = new StringBuilder();
        try (BufferedReader r = new BufferedReader(new InputStreamReader(p.getInputStream()))) {
            String line;
            while ((line = r.readLine()) != null) {
                out.append(line).append('\n');
            }
        }
        int rc = p.waitFor();
        return rc == 0 ? out.toString().trim() : "ERROR(" + rc + "): " + out.toString().trim();
    }

    @GetMapping
    public Map<String, Object> list() {
        List<Map<String, Object>> result = new ArrayList<>();
        for (Map.Entry<String, String> entry : SERVICES.entrySet()) {
            String unit = entry.getKey();
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", unit);
            item.put("name", unit.replace(".service", ""));
            item.put("component", entry.getValue());
            try {
                item.put("active", systemctl("systemctl", "is-active", unit));
                item.put("enabled", systemctl("systemctl", "is-enabled", unit));
                item.put("result", systemctl("systemctl", "--no-legend", "--no-pager", "show", unit,
                    "-p", "Result", "--value"));
            } catch (Exception ex) {
                item.put("active", "unknown");
                item.put("enabled", "unknown");
                item.put("result", "error");
            }
            result.add(item);
        }
        return Map.of("data", result);
    }

    @PostMapping("/{name}/{action}")
    public Map<String, Object> command(@PathVariable("name") String name,
                                       @PathVariable("action") String action) {
        if (!SERVICES.containsKey(name + ".service")) {
            throw new IllegalArgumentException("Unknown service: " + name);
        }
        if (!ACTIONS.contains(action)) {
            throw new IllegalArgumentException("Unsupported action: " + action);
        }
        try {
            String output = systemctl("systemctl", action, name + ".service");
            if (output.startsWith("ERROR")) {
                throw new IllegalArgumentException("systemctl " + action + " " + name + ": " + output);
            }
            String state = systemctl("systemctl", "is-active", name + ".service");
            return Map.of("message", "Service " + action + " executed", "active", state, "detail", output);
        } catch (IllegalArgumentException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new IllegalArgumentException("Failed to run " + action + " on " + name + ": " + ex.getMessage());
        }
    }
}