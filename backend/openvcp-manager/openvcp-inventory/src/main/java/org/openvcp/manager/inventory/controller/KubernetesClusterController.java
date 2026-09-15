package org.openvcp.manager.inventory.controller;

import org.openvcp.manager.inventory.service.KubernetesClusterService;
import org.openvcp.manager.inventory.service.KubernetesProvisioningService;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;
import java.util.UUID;

/**
 * Kubernetes Platform Layer REST API. Clusters are shown as real entities tied
 * to the existing Infrastructure Cluster / zone / storage / network by name.
 */
@RestController
@RequestMapping("/api/v1/kubernetes/clusters")
public class KubernetesClusterController {

    private final KubernetesClusterService service;
    private final KubernetesProvisioningService provisioning;

    public KubernetesClusterController(KubernetesClusterService service,
                                       KubernetesProvisioningService provisioning) {
        this.service = service;
        this.provisioning = provisioning;
    }

    @GetMapping
    public Map<String, Object> list() {
        return Map.of("data", service.list());
    }

    @PostMapping
    @Transactional
    public Map<String, Object> create(@RequestBody Map<String, Object> body) throws Exception {
        return service.create(body);
    }

    @GetMapping("/{id}")
    public Map<String, Object> detail(@PathVariable("id") UUID id) {
        return Map.of("data", service.clusterDto(service.require(id)));
    }

    @PostMapping("/{id}/provision")
    public Map<String, Object> provision(@PathVariable("id") UUID id) {
        return provisioning.provision(id);
    }

    @DeleteMapping("/{id}")
    @Transactional
    public Map<String, Object> delete(@PathVariable("id") UUID id) {
        service.delete(id);
        return Map.of("message", "Kubernetes cluster deleted");
    }

    /** Node pools of a cluster. */
    @GetMapping("/{id}/pools")
    public Map<String, Object> pools(@PathVariable("id") UUID id) {
        service.require(id);
        return Map.of("data", service.pools(id).stream().map(service::poolDto).toList());
    }

    @PostMapping("/{id}/pools")
    @Transactional
    public Map<String, Object> createPool(@PathVariable("id") UUID id, @RequestBody Map<String, Object> body) {
        return service.createPool(id, body);
    }

    @DeleteMapping("/pools/{poolId}")
    @Transactional
    public Map<String, Object> deletePool(@PathVariable("poolId") UUID poolId) {
        service.deletePool(poolId);
        return Map.of("message", "Node pool deleted");
    }

    /** Nodes of a cluster (with live Incus instance state). */
    @GetMapping("/{id}/nodes")
    public Map<String, Object> nodes(@PathVariable("id") UUID id) {
        service.require(id);
        return Map.of("data", service.nodes(id).stream().map(service::nodeDto).toList());
    }

    @PostMapping("/{id}/nodes")
    @Transactional
    public Map<String, Object> createNode(@PathVariable("id") UUID id, @RequestBody Map<String, Object> body) {
        return service.createNode(id, body);
    }

    @DeleteMapping("/nodes/{nodeId}")
    @Transactional
    public Map<String, Object> deleteNode(@PathVariable("nodeId") UUID nodeId) {
        service.deleteNode(nodeId);
        return Map.of("message", "Kubernetes node deleted");
    }

    @ExceptionHandler(IllegalArgumentException.class)
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    public Map<String, String> handleBadRequest(IllegalArgumentException ex) {
        return Map.of("detail", ex.getMessage());
    }
}