package org.openvcp.manager.inventory.controller;

import org.openvcp.manager.inventory.service.ResourceAuditService;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/v1/ips")
public class IpAddressController {

    private final ResourceAuditService audit;

    public IpAddressController(ResourceAuditService audit) {
        this.audit = audit;
    }

    @GetMapping
    public Map<String, Object> list() throws Exception {
        List<Map<String, Object>> data = audit.ipInventory();
        return Map.of("data", data);
    }

    @ExceptionHandler(IllegalArgumentException.class)
    @ResponseStatus(HttpStatus.BAD_REQUEST)    public Map<String, String> handleBadRequest(IllegalArgumentException ex) {
        return Map.of("detail", ex.getMessage());
    }
}