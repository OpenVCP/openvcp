package org.openvcp.manager.inventory.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;

/**
 * Proxies host metrics from the openvcp-observability service.
 */
@RestController
@RequestMapping("/api/v1/metrics")
public class MetricsController {

    private final String observabilityUrl;
    private final HttpClient httpClient = HttpClient.newHttpClient();
    private final ObjectMapper mapper = new ObjectMapper();

    public MetricsController(@Value("${openvcp.observability.base-url}") String observabilityUrl) {
        this.observabilityUrl = observabilityUrl;
    }

    @GetMapping
    public JsonNode list() throws Exception {
        return fetch("/api/v1/metrics");
    }

    @GetMapping("/latest")
    public JsonNode latest() throws Exception {
        return fetch("/api/v1/metrics/latest");
    }

    private JsonNode fetch(String path) throws Exception {
        HttpRequest request = HttpRequest.newBuilder()
            .uri(URI.create(observabilityUrl + path))
            .header("Accept", "application/json")
            .GET()
            .build();
        HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() != 200) {
            throw new RuntimeException("Observability error " + response.statusCode());
        }
        return mapper.readTree(response.body());
    }
}
