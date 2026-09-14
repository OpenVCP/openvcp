package org.openvcp.manager.inventory.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.openvcp.manager.database.entity.BackupPolicyEntity;
import org.openvcp.manager.database.entity.RecoveryPointEntity;
import org.openvcp.manager.database.repository.BackupPolicyRepository;
import org.openvcp.manager.database.repository.RecoveryPointRepository;
import org.openvcp.manager.inventory.service.OpenVcpBackupEngine;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.nio.file.Files;
import java.nio.file.Path;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Stream;

/**
 * Native backup layer: {@code openvcp-backup}.
 *
 * <p>Policies define what/when/how-much to protect; every run produces
 * self-contained recovery point archives in the local backup store and can be
 * instantiated back as a brand new instance. The DR endpoints expose the
 * restoration planning surface for the UI.</p>
 */
@RestController
@RequestMapping("/api/v1/backup")
public class BackupController {

    private final BackupPolicyRepository policyRepository;
    private final RecoveryPointRepository pointRepository;
    private final OpenVcpBackupEngine engine;

    public BackupController(BackupPolicyRepository policyRepository,
                            RecoveryPointRepository pointRepository,
                            OpenVcpBackupEngine engine) {
        this.policyRepository = policyRepository;
        this.pointRepository = pointRepository;
        this.engine = engine;
    }

    // ------------------------------------------------------------------ overview

    @GetMapping("/overview")
    public Map<String, Object> overview() {
        List<BackupPolicyEntity> policies = policyRepository.findAll();
        long active = policies.stream().filter(BackupPolicyEntity::isEnabled).count();
        long running = pointRepository.countByStatus("running");
        long totalPoints = pointRepository.count();
        long totalBytes = 0;
        OffsetDateTime lastRun = null;
        for (RecoveryPointEntity p : pointRepository.findAll()) {
            totalBytes += p.getArchiveSize();
            if (p.getCreatedAt() != null && (lastRun == null || p.getCreatedAt().isAfter(lastRun))) {
                lastRun = p.getCreatedAt();
            }
        }
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("policies", policies.size());
        result.put("policiesActive", active);
        result.put("recoveryPoints", totalPoints);
        result.put("running", running);
        result.put("totalBytes", totalBytes);
        result.put("lastRecoveryPoint", lastRun);
        result.put("store", engine.storeInfo());
        return result;
    }

    @GetMapping("/health")
    public Map<String, Object> health() {
        Map<String, Object> store = engine.storeInfo();
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("status", "online".equals(store.get("status")) ? "UP" : "DOWN");
        result.put("store", store);
        return result;
    }

    @GetMapping("/metrics")
    public Map<String, Object> metrics() {
        return overview();
    }

    @GetMapping("/repositories")
    public Map<String, Object> repositories() {
        List<Map<String, Object>> data = new ArrayList<>();
        Map<String, Object> local = engine.storeInfo();
        local.put("id", "local");
        local.put("name", "openvcp-backup (local)");
        data.add(local);
        return Map.of("data", data);
    }

    @GetMapping("/instances")
    public Map<String, Object> instances() throws Exception {
        return Map.of("data", engine.listBackupTargets());
    }

    // ------------------------------------------------------------------ policies

    @GetMapping("/policies")
    public Map<String, Object> policies() {
        List<Map<String, Object>> data = new ArrayList<>();
        for (BackupPolicyEntity p : policyRepository.findAll()) {
            data.add(policyDto(p));
        }
        return Map.of("data", data);
    }

    @GetMapping("/policies/{id}")
    public Map<String, Object> policy(@PathVariable("id") UUID id) {
        return policyDto(requirePolicy(id));
    }

    @PostMapping("/policies")
    @Transactional
    public Map<String, Object> createPolicy(@RequestBody Map<String, Object> body) {
        BackupPolicyEntity policy = new BackupPolicyEntity();
        applyPolicy(policy, body, true);
        if (policyRepository.findByName(policy.getName()).isPresent()) {
            throw new IllegalArgumentException("A policy named '" + policy.getName() + "' already exists");
        }
        policyRepository.save(policy);
        return Map.of("message", "Backup policy created", "id", policy.getId().toString());
    }

    @PutMapping("/policies/{id}")
    @Transactional
    public Map<String, Object> updatePolicy(@PathVariable("id") UUID id, @RequestBody Map<String, Object> body) {
        BackupPolicyEntity policy = requirePolicy(id);
        applyPolicy(policy, body, false);
        policyRepository.save(policy);
        return Map.of("message", "Backup policy updated");
    }

    @DeleteMapping("/policies/{id}")
    @Transactional
    public Map<String, Object> deletePolicy(@PathVariable("id") UUID id) {
        BackupPolicyEntity policy = requirePolicy(id);
        for (RecoveryPointEntity p : pointRepository.findByPolicyIdOrderByCreatedAtDesc(id)) {
            engine.deleteRecoveryPoint(p);
        }
        policyRepository.delete(policy);
        return Map.of("message", "Backup policy deleted");
    }

    @PostMapping("/policies/{id}/clone")
    @Transactional
    public Map<String, Object> clonePolicy(@PathVariable("id") UUID id) {
        BackupPolicyEntity source = requirePolicy(id);
        BackupPolicyEntity copy = new BackupPolicyEntity();
        copy.setName(uniqueCloneName(source.getName()));
        copy.setDescription(source.getDescription());
        copy.setTargetType(source.getTargetType());
        copy.setTarget(source.getTarget());
        copy.setProject(source.getProject());
        copy.setIntervalMinutes(source.getIntervalMinutes());
        copy.setCron(source.getCron());
        copy.setRetentionCount(source.getRetentionCount());
        copy.setEnabled(false);
        copy.setStatus("idle");
        policyRepository.save(copy);
        return Map.of("message", "Backup policy cloned", "id", copy.getId().toString(), "name", copy.getName());
    }

    private String uniqueCloneName(String base) {
        String candidate = base + " (copy)";
        int n = 2;
        while (policyRepository.findByName(candidate).isPresent()) {
            candidate = base + " (copy " + n + ")";
            n++;
        }
        return candidate;
    }

    @PostMapping("/policies/{id}/run")
    public Map<String, Object> runPolicy(@PathVariable("id") UUID id) {
        BackupPolicyEntity policy = requirePolicy(id);
        if (!engine.startPolicyAsync(policy)) {
            throw new IllegalArgumentException("Policy '" + policy.getName() + "' is already running");
        }
        return Map.of("message", "Backup started", "name", policy.getName());
    }

    // ------------------------------------------------------------------ recovery points

    @GetMapping("/recovery-points")
    public Map<String, Object> recoveryPoints(
            @RequestParam(value = "policyId", required = false) UUID policyId,
            @RequestParam(value = "status", required = false) String status) {
        Stream<RecoveryPointEntity> stream = policyId != null
            ? pointRepository.findByPolicyIdOrderByCreatedAtDesc(policyId).stream()
            : pointRepository.findAll().stream()
                .sorted((a, b) -> {
                    if (a.getCreatedAt() == null) return 1;
                    if (b.getCreatedAt() == null) return -1;
                    return b.getCreatedAt().compareTo(a.getCreatedAt());
                });
        if (status != null && !status.isBlank()) {
            stream = stream.filter(p -> status.equalsIgnoreCase(p.getStatus()));
        }
        List<Map<String, Object>> data = new ArrayList<>();
        for (RecoveryPointEntity p : stream.toList()) {
            data.add(pointDto(p));
        }
        return Map.of("data", data);
    }

    @DeleteMapping("/recovery-points/{id}")
    @Transactional
    public Map<String, Object> deleteRecoveryPoint(@PathVariable("id") UUID id) {
        RecoveryPointEntity point = requirePoint(id);
        engine.deleteRecoveryPoint(point);
        return Map.of("message", "Recovery point deleted");
    }

    @GetMapping("/recovery-points/{id}/download")
    public ResponseEntity<ByteArrayResource> downloadRecoveryPoint(@PathVariable("id") UUID id) throws Exception {
        RecoveryPointEntity point = requirePoint(id);
        Path archive = Path.of(point.getArchivePath());
        if (!Files.exists(archive)) {
            throw new IllegalArgumentException("Recovery point archive is missing on disk");
        }
        byte[] bytes = Files.readAllBytes(archive);
        ByteArrayResource resource = new ByteArrayResource(bytes);
        HttpHeaders headers = new HttpHeaders();
        headers.add(HttpHeaders.CONTENT_DISPOSITION,
            "attachment; filename=\"" + point.getSnapshotName() + ".tar.gz\"");
        return ResponseEntity.ok()
            .headers(headers)
            .contentType(MediaType.APPLICATION_OCTET_STREAM)
            .contentLength(bytes.length)
            .body(resource);
    }

    @PostMapping("/recovery-points/{id}/restore")
    public Map<String, Object> restoreRecoveryPoint(@PathVariable("id") UUID id,
                                                    @RequestBody(required = false) Map<String, Object> body) {
        RecoveryPointEntity point = requirePoint(id);
        String targetName = body == null ? null : (String) body.get("targetName");
        boolean overwrite = body != null && Boolean.TRUE.equals(body.get("overwrite"));
        if (!"completed".equals(point.getStatus())) {
            throw new IllegalArgumentException("Only completed recovery points can be restored");
        }
        String target = targetName == null || targetName.isBlank() ? point.getInstanceName() : targetName.trim();
        UUID pointId = point.getId();
        String project = point.getProject();
        engine.submit(() -> {
            RecoveryPointEntity p = pointRepository.findById(pointId).orElse(null);
            if (p != null) {
                engine.restore(p, target, overwrite);
            }
        });
        return Map.of("message", "Restore started", "targetName", target, "project", project);
    }

    @PostMapping("/dr/restore")
    public Map<String, Object> drRestore(@RequestBody Map<String, Object> body) {
        UUID id = body.get("recoveryPointId") == null
            ? null
            : UUID.fromString(body.get("recoveryPointId").toString());
        if (id == null) {
            throw new IllegalArgumentException("recoveryPointId is required for disaster recovery");
        }
        return restoreRecoveryPoint(id, body);
    }

    @GetMapping("/dr/overview")
    public Map<String, Object> drOverview() {
        List<RecoveryPointEntity> all = pointRepository.findAll().stream()
            .filter(p -> "completed".equals(p.getStatus()))
            .sorted((a, b) -> {
                if (a.getCreatedAt() == null) return 1;
                if (b.getCreatedAt() == null) return -1;
                return b.getCreatedAt().compareTo(a.getCreatedAt());
            })
            .toList();
        long totalBytes = 0;
        for (RecoveryPointEntity p : all) {
            totalBytes += p.getArchiveSize();
        }
        Map<String, Object> byInstance = new LinkedHashMap<>();
        for (RecoveryPointEntity p : all) {
            byInstance.putIfAbsent(p.getInstanceName() + "@" + p.getProject(), p);
        }
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("recoveryPoints", all.size());
        result.put("totalBytes", totalBytes);
        result.put("protectedInstances", byInstance.size());
        result.put("policiesActive", policyRepository.findByEnabledTrue().size());
        result.put("lastRecoveryPoint", all.isEmpty() ? null : all.get(0).getCreatedAt());
        return result;
    }

    // ------------------------------------------------------------------ helpers

    @SuppressWarnings("unchecked")
    private void applyPolicy(BackupPolicyEntity policy, Map<String, Object> body, boolean creating) {
        if (body.get("name") != null) {
            String name = body.get("name").toString().trim();
            if (name.isBlank()) {
                throw new IllegalArgumentException("Policy name is required");
            }
            policy.setName(name);
        }
        if (body.get("description") != null) {
            policy.setDescription(body.get("description").toString());
        }
        if (body.get("targetType") != null) {
            String type = body.get("targetType").toString();
            if (!"instance".equals(type) && !"all".equals(type)) {
                throw new IllegalArgumentException("targetType must be 'instance' or 'all'");
            }
            policy.setTargetType(type);
        }
        if (body.get("target") != null) {
            policy.setTarget(body.get("target").toString().isBlank() ? null : body.get("target").toString());
        }
        if (body.get("project") != null) {
            String project = body.get("project").toString();
            if (project.isBlank()) {
                throw new IllegalArgumentException("Project is required");
            }
            policy.setProject(project);
        }
        if (body.get("intervalMinutes") != null) {
            policy.setIntervalMinutes(Integer.parseInt(body.get("intervalMinutes").toString()));
        }
        if (body.containsKey("cron")) {
            Object cron = body.get("cron");
            policy.setCron(cron == null || cron.toString().isBlank() ? null : cron.toString());
        }
        if (body.get("retentionCount") != null) {
            policy.setRetentionCount(Integer.parseInt(body.get("retentionCount").toString()));
        }
        if (body.get("enabled") != null) {
            if (body.get("enabled") instanceof Boolean b) {
                policy.setEnabled(b);
            } else {
                policy.setEnabled(Boolean.parseBoolean(body.get("enabled").toString()));
            }
        }
        if (creating) {
            policy.setStatus("idle");
        }
    }

    private BackupPolicyEntity requirePolicy(UUID id) {
        return policyRepository.findById(id)
            .orElseThrow(() -> new IllegalArgumentException("Backup policy not found"));
    }

    private RecoveryPointEntity requirePoint(UUID id) {
        return pointRepository.findById(id)
            .orElseThrow(() -> new IllegalArgumentException("Recovery point not found"));
    }

    private Map<String, Object> policyDto(BackupPolicyEntity p) {
        Map<String, Object> item = new LinkedHashMap<>();
        item.put("id", p.getId().toString());
        item.put("name", p.getName());
        item.put("description", p.getDescription());
        item.put("targetType", p.getTargetType());
        item.put("target", p.getTarget());
        item.put("project", p.getProject());
        item.put("intervalMinutes", p.getIntervalMinutes());
        item.put("cron", p.getCron());
        item.put("retentionCount", p.getRetentionCount());
        item.put("enabled", p.isEnabled());
        item.put("status", p.getStatus());
        item.put("lastStatus", p.getLastStatus());
        item.put("lastError", p.getLastError());
        item.put("lastRunAt", p.getLastRunAt());
        item.put("createdAt", p.getCreatedAt());
        return item;
    }

    private Map<String, Object> pointDto(RecoveryPointEntity p) {
        Map<String, Object> item = new LinkedHashMap<>();
        item.put("id", p.getId().toString());
        item.put("policyId", p.getPolicyId().toString());
        item.put("instanceName", p.getInstanceName());
        item.put("project", p.getProject());
        item.put("archivePath", p.getArchivePath());
        item.put("archiveSize", p.getArchiveSize());
        item.put("status", p.getStatus());
        item.put("error", p.getError());
        item.put("snapshotName", p.getSnapshotName());
        item.put("createdAt", p.getCreatedAt());
        item.put("completedAt", p.getCompletedAt());
        policyRepository.findById(p.getPolicyId()).ifPresent(pol -> item.put("policyName", pol.getName()));
        return item;
    }

    @ExceptionHandler(IllegalArgumentException.class)
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    public Map<String, String> handleBadRequest(IllegalArgumentException ex) {
        return Map.of("detail", ex.getMessage());
    }
}