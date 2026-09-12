package org.openvcp.manager.inventory.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Proxies observability queries directly to VictoriaMetrics.
 * Endpoints match the frontend observability.ts service:
 *   GET  /metrics?query=X        → instant query
 *   POST /metrics/query          → range query
 *   GET  /instances              → derived from openvcp_instance_info
 *   GET  /repositories           → derived from storage pool metrics
 *   GET  /alerts                 → built-in threshold alerts
 */
@RestController
@RequestMapping("/api/v1/observability")
public class ObservabilityController {

    private static final String VM = "http://localhost:8428";
    private final HttpClient http = HttpClient.newHttpClient();
    private final ObjectMapper mapper = new ObjectMapper();

    @GetMapping("/metrics")
    public JsonNode instantQuery(@RequestParam("query") String query) throws Exception {
        return vmGet("/api/v1/query?query=" + encode(query));
    }

    @PostMapping("/metrics/query")
    public JsonNode rangeQuery(@RequestBody Map<String, Object> body) throws Exception {
        String query = (String) body.getOrDefault("query", "up");
        Object start = body.getOrDefault("start", System.currentTimeMillis() / 1000 - 3600);
        Object end = body.getOrDefault("end", System.currentTimeMillis() / 1000);
        String step = String.valueOf(body.getOrDefault("step", "60"));
        String url = "/api/v1/query_range?query=" + encode(query)
            + "&start=" + start + "&end=" + end + "&step=" + step;
        return vmGet(url);
    }

    @GetMapping("/instances")
    public JsonNode listInstances() throws Exception {
        JsonNode vm = vmGet("/api/v1/query?query=openvcp_instance_info");
        JsonNode series = vm.path("data").path("result");
        ArrayNode list = mapper.createArrayNode();
        java.util.Map<String, com.fasterxml.jackson.databind.node.ObjectNode> byName = new java.util.LinkedHashMap<>();
        java.util.Map<String, JsonNode> meta = new java.util.LinkedHashMap<>();
        for (JsonNode s : series) {
            JsonNode m = s.path("metric");
            String name = m.has("exported_instance")
                ? m.path("exported_instance").asText("")
                : m.has("instance_name") ? m.path("instance_name").asText("") : "";
            if (name.isEmpty() || name.indexOf(':') >= 0) continue;
            meta.put(name, s);
            String status = m.path("status").asText("");
            if (status.equals("Running")) {
                ObjectNode node = mapper.createObjectNode();
                node.put("name", name);
                node.put("type", m.path("type").asText("unknown"));
                node.put("status", status);
                byName.put(name, node);
            }
        }
        for (java.util.Map.Entry<String, JsonNode> e : meta.entrySet()) {
            if (byName.containsKey(e.getKey())) continue;
            JsonNode m = e.getValue().path("metric");
            ObjectNode node = mapper.createObjectNode();
            node.put("name", e.getKey());
            node.put("type", m.path("type").asText("unknown"));
            node.put("status", m.path("status").asText("unknown"));
            byName.put(e.getKey(), node);
        }
        for (ObjectNode n : byName.values()) list.add(n);
        ObjectNode envelope = mapper.createObjectNode();
        envelope.set("data", list);
        return envelope;
    }

    @GetMapping("/repositories")
    public JsonNode listRepositories() throws Exception {
        JsonNode used = vmGet("/api/v1/query?query=openvcp_storage_pool_used_bytes");
        JsonNode total = vmGet("/api/v1/query?query=openvcp_storage_pool_total_bytes");
        Map<String, long[]> pools = new LinkedHashMap<>();
        for (JsonNode s : used.path("data").path("result")) {
            String pool = s.path("metric").path("pool").asText("");
            long val = Long.parseLong(s.path("value").path(1).asText("0"));
            pools.computeIfAbsent(pool, k -> new long[2])[0] = val;
        }
        for (JsonNode s : total.path("data").path("result")) {
            String pool = s.path("metric").path("pool").asText("");
            long val = Long.parseLong(s.path("value").path(1).asText("0"));
            pools.computeIfAbsent(pool, k -> new long[2])[1] = val;
        }
        ArrayNode list = mapper.createArrayNode();
        for (Map.Entry<String, long[]> e : pools.entrySet()) {
            ObjectNode node = mapper.createObjectNode();
            node.put("name", e.getKey());
            node.put("driver", "zfs");
            node.put("used_bytes", e.getValue()[0]);
            node.put("total_bytes", e.getValue()[1]);
            list.add(node);
        }
        ObjectNode envelope = mapper.createObjectNode();
        envelope.set("data", list);
        return envelope;
    }

    @GetMapping("/alerts")
    public JsonNode listAlerts() throws Exception {
        ArrayNode list = mapper.createArrayNode();
        alertThreshold(list, "/api/v1/query?query=openvcp_host_load1%20%2F%20openvcp_host_cpu_cores_total",
            "host", "High Host Load", "host-load-", 0.85, 0.7,
            v -> "Host CPU load at " + (int) (v * 100) + "%", "warn-high-load");
        alertThreshold(list, "/api/v1/query?query=openvcp_host_memory_used_bytes%20%2F%20openvcp_host_memory_bytes",
            "host", "High Memory Usage", "host-mem-", 0.85, 0.7,
            v -> "Host memory at " + (int) (v * 100) + "%", "warn-high-mem");
        alertThreshold(list, "/api/v1/query?query=openvcp_storage_pool_used_bytes%20%2F%20openvcp_storage_pool_total_bytes",
            "pool", "High Storage Usage", "pool-", 0.85, 0.7,
            v -> "Storage pool at " + (int) (v * 100) + "%", "warn-high-storage");

        JsonNode agentUp = vmGet("/api/v1/query?query=openvcp_agent_up");
        for (JsonNode s : agentUp.path("data").path("result")) {
            double val = Double.parseDouble(s.path("value").path(1).asText("0"));
            if (val < 1) {
                ObjectNode alert = mapper.createObjectNode();
                alert.put("name", "Agent Offline");
                alert.put("key", "agent-" + s.path("metric").path("host").asText("unknown"));
                alert.put("detail", "openvcp-agent is not reporting metrics");
                alert.put("severity", "critical");
                alert.put("status", "active");
                list.add(alert);
            }
        }

        JsonNode freshness = vmGet("/api/v1/query?query=time()%20-%20max%20by%20()%20(timestamp(openvcp_instance_info))");
        for (JsonNode s : freshness.path("data").path("result")) {
            double age = Double.parseDouble(s.path("value").path(1).asText("0"));
            if (age > 120) {
                ObjectNode alert = mapper.createObjectNode();
                alert.put("name", "Stale Telemetry");
                alert.put("key", "stale-telemetry");
                alert.put("detail", "No fresh samples for " + (int) age + "s — agent may be down");
                alert.put("severity", age > 600 ? "critical" : "warning");
                alert.put("status", "active");
                list.add(alert);
            }
        }

        ObjectNode envelope = mapper.createObjectNode();
        envelope.set("data", list);
        return envelope;
    }

    private void alertThreshold(ArrayNode list, String url, String labelKey, String name, String keyPrefix,
                                double critical, double warn, java.util.function.DoubleFunction<String> detailFn, String alertKeyTag) throws Exception {
        JsonNode res = vmGet(url);
        for (JsonNode s : res.path("data").path("result")) {
            double ratio = Double.parseDouble(s.path("value").path(1).asText("0"));
            String key = s.path("metric").path(labelKey).asText("unknown");
            if (ratio > critical) {
                ObjectNode alert = mapper.createObjectNode();
                alert.put("name", name);
                alert.put("key", keyPrefix + key);
                alert.put("detail", detailFn.apply(ratio));
                alert.put("severity", "critical");
                alert.put("status", "active");
                list.add(alert);
            } else if (ratio > warn) {
                ObjectNode alert = mapper.createObjectNode();
                alert.put("name", name);
                alert.put("key", keyPrefix + key);
                alert.put("detail", detailFn.apply(ratio));
                alert.put("severity", "warning");
                alert.put("status", "active");
                list.add(alert);
            }
        }
    }

    @GetMapping(value = {"/health/live", "/health/live/"})
    public JsonNode healthLive() {
        ObjectNode node = mapper.createObjectNode();
        node.put("status", "ok");
        node.put("timestamp", java.time.OffsetDateTime.now().toString());
        return node;
    }

    @GetMapping(value = {"/health/ready", "/health/ready/"})
    public JsonNode healthReady() throws Exception {
        ObjectNode node = mapper.createObjectNode();
        ArrayNode components = mapper.createArrayNode();
        boolean vmOk = false;
        try {
            JsonNode vm = vmGet("/api/v1/query?query=up");
            vmOk = vm.path("status").asText("").equals("success");
        } catch (Exception ignore) {
            vmOk = false;
        }
        ObjectNode vmComp = mapper.createObjectNode();
        vmComp.put("name", "victoriametrics");
        vmComp.put("status", vmOk ? "ready" : "not_ready");
        components.add(vmComp);

        ObjectNode hostComp = mapper.createObjectNode();
        hostComp.put("name", "manager-db");
        hostComp.put("status", "ready");
        components.add(hostComp);

        node.put("status", vmOk ? "ready" : "not_ready");
        node.set("components", components);
        node.put("timestamp", java.time.OffsetDateTime.now().toString());
        return node;
    }

    @GetMapping(value = {"/health", "/health/"})
    public JsonNode health() throws Exception {
        ObjectNode node = mapper.createObjectNode();
        boolean ok = false;
        try {
            JsonNode vm = vmGet("/api/v1/query?query=up");
            ok = vm.path("status").asText("").equals("success");
        } catch (Exception ignore) {
            ok = false;
        }
        node.put("status", ok ? "ok" : "degraded");
        node.put("version", "openvcp-observability-1.0");
        node.put("database", "ok");
        node.put("victoriametrics", ok ? "ok" : "unreachable");
        node.put("timestamp", java.time.OffsetDateTime.now().toString());
        return node;
    }

    private JsonNode vmGet(String path) throws Exception {
        HttpRequest request = HttpRequest.newBuilder()
            .uri(URI.create(VM + path))
            .header("Accept", "application/json")
            .GET().build();
        HttpResponse<String> resp = http.send(request, HttpResponse.BodyHandlers.ofString());
        return mapper.readTree(resp.body());
    }

    private static String encode(String s) {
        return URLEncoder.encode(s, StandardCharsets.UTF_8);
    }
}
