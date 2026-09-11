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
        java.util.Set<String> seen = new java.util.LinkedHashSet<>();
        for (JsonNode s : series) {
            JsonNode m = s.path("metric");
            String name = m.has("exported_instance")
                ? m.path("exported_instance").asText("")
                : m.has("instance_name") ? m.path("instance_name").asText("") : "";
            if (name.isEmpty() || name.indexOf(':') >= 0 || seen.contains(name)) continue;
            seen.add(name);
            ObjectNode node = mapper.createObjectNode();
            node.put("name", name);
            node.put("type", m.path("type").asText("unknown"));
            node.put("status", m.path("status").asText("unknown"));
            list.add(node);
        }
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

        JsonNode loadRes = vmGet("/api/v1/query?query=openvcp_host_load1%20%2F%20openvcp_host_cpu_cores_total");
        for (JsonNode s : loadRes.path("data").path("result")) {
            double ratio = Double.parseDouble(s.path("value").path(1).asText("0"));
            String host = s.path("metric").path("host").asText("unknown");
            if (ratio > 0.85) {
                ObjectNode alert = mapper.createObjectNode();
                alert.put("name", "High Host Load");
                alert.put("key", "host-load-" + host);
                alert.put("detail", "Host " + host + " CPU load at " + (int) (ratio * 100) + "%");
                list.add(alert);
            }
        }

        JsonNode memRes = vmGet("/api/v1/query?query=openvcp_host_memory_used_bytes%20%2F%20openvcp_host_memory_bytes");
        for (JsonNode s : memRes.path("data").path("result")) {
            double ratio = Double.parseDouble(s.path("value").path(1).asText("0"));
            String host = s.path("metric").path("host").asText("unknown");
            if (ratio > 0.85) {
                ObjectNode alert = mapper.createObjectNode();
                alert.put("name", "High Memory Usage");
                alert.put("key", "host-mem-" + host);
                alert.put("detail", "Host " + host + " memory at " + (int) (ratio * 100) + "%");
                list.add(alert);
            }
        }

        JsonNode storeRes = vmGet("/api/v1/query?query=openvcp_storage_pool_used_bytes%20%2F%20openvcp_storage_pool_total_bytes");
        for (JsonNode s : storeRes.path("data").path("result")) {
            double ratio = Double.parseDouble(s.path("value").path(1).asText("0"));
            String pool = s.path("metric").path("pool").asText("unknown");
            if (ratio > 0.85) {
                ObjectNode alert = mapper.createObjectNode();
                alert.put("name", "High Storage Usage");
                alert.put("key", "pool-" + pool);
                alert.put("detail", "Pool " + pool + " at " + (int) (ratio * 100) + "%");
                list.add(alert);
            }
        }

        ObjectNode envelope = mapper.createObjectNode();
        envelope.set("data", list);
        return envelope;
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
