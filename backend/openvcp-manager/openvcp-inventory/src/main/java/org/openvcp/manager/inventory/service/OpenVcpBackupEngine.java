package org.openvcp.manager.inventory.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.openvcp.manager.database.entity.BackupPolicyEntity;
import org.openvcp.manager.database.entity.RecoveryPointEntity;
import org.openvcp.manager.database.repository.BackupPolicyRepository;
import org.openvcp.manager.database.repository.RecoveryPointRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import jakarta.annotation.PostConstruct;
import jakarta.annotation.PreDestroy;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.UUID;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.zip.ZipOutputStream;
import java.util.zip.GZIPOutputStream;

/**
 * Native {@code openvcp-backup} engine.
 *
 * <p>A policy run snapshots each selected instance, exports the snapshot as a
 * self-contained archive into the local backup store
 * ({@code /var/lib/openvcp-backup/<project>/<instance>/}) and records a
 * recovery point. Retention is enforced after every run and recovery points
 * can be restored to the original or a brand new instance (disaster recovery)
 * by importing the archive back into Incus as an image and instantiating it.
 * Runs are executed off the request thread so the API answers immediately.</p>
 */
@Service
public class OpenVcpBackupEngine {

    private final IncusClient incus;
    private final BackupPolicyRepository policyRepository;
    private final RecoveryPointRepository pointRepository;
    private final TelemetryService telemetry;
    private final ObjectMapper mapper = new ObjectMapper();
    private final ExecutorService executor;
    private final Path store;

    public OpenVcpBackupEngine(IncusClient incus,
                               BackupPolicyRepository policyRepository,
                               RecoveryPointRepository pointRepository,
                               TelemetryService telemetry,
                               @Value("${openvcp.backup.store-path:/var/lib/openvcp-backup}") String storePath) {
        this.incus = incus;
        this.policyRepository = policyRepository;
        this.pointRepository = pointRepository;
        this.telemetry = telemetry;
        this.store = Path.of(storePath);
        this.executor = Executors.newFixedThreadPool(4, r -> {
            Thread t = new Thread(r, "openvcp-backup");
            t.setDaemon(true);
            return t;
        });
    }

    @PostConstruct
    public void recoverStartupState() {
        // A crash may leave policies marked as running; make them runnable again.
        List<BackupPolicyEntity> stuck = policyRepository.findByEnabledTrueAndStatus("running");
        for (BackupPolicyEntity p : stuck) {
            p.setStatus("idle");
            p.setLastStatus("interrupted");
            p.setLastError("Manager restarted while the backup was running");
            policyRepository.save(p);
        }
    }

    @PreDestroy
    public void shutdown() {
        executor.shutdownNow();
    }

    /** Schedules a policy run. Never blocks; returns once the run is queued. */
    public boolean startPolicyAsync(BackupPolicyEntity policy) {
        if ("running".equals(policy.getStatus())) {
            return false;
        }
        policy.setStatus("running");
        policy.setLastStatus("running");
        policy.setLastError(null);
        policyRepository.save(policy);
        UUID id = policy.getId();
        executor.submit(() -> executePolicy(id));
        return true;
    }

    /** Runs an arbitrary task on the backup worker pool (restores, etc.). */
    public void submit(Runnable task) {
        executor.submit(task);
    }

    /** Executes a single instance backup for a policy and records the recovery point. */
    private void executePolicy(UUID policyId) {
        BackupPolicyEntity policy = policyRepository.findById(policyId).orElse(null);
        if (policy == null) {
            return;
        }
        OffsetDateTime started = OffsetDateTime.now();
        try {
            List<String> instances = resolveInstances(policy);
            for (String instance : instances) {
                createRecoveryPoint(policy, instance);
            }
            enforceRetention(policy);
            policy.setStatus("idle");
            policy.setLastStatus("completed");
            policy.setLastError(null);
            policy.setLastRunAt(OffsetDateTime.now());
            policyRepository.save(policy);
            telemetry.event("backup", "info", "openvcp-manager",
                "Policy " + policy.getName() + " completed ("
                    + instances.size() + " instance(s), "
                    + (System.currentTimeMillis() - started.toInstant().toEpochMilli()) + "ms)",
                policy.getName());
            telemetry.audit("openvcp", "backup-run", policy.getName(), "success");
        } catch (Exception ex) {
            policy.setStatus("idle");
            policy.setLastStatus("error");
            policy.setLastError(ex.getMessage());
            policyRepository.save(policy);
            telemetry.event("backup", "error", "openvcp-manager",
                "Policy " + policy.getName() + " failed: " + ex.getMessage(), policy.getName());
            telemetry.audit("openvcp", "backup-run", policy.getName(), "failed");
        }
    }

    private List<String> resolveInstances(BackupPolicyEntity policy) throws Exception {
        String project = safeName(policy.getProject());
        List<String> result = new ArrayList<>();
        if ("all".equalsIgnoreCase(policy.getTargetType())) {
            JsonNode urls = incus.metadata("/1.0/instances?project=" + project);
            for (JsonNode url : urls) {
                String raw = url.asText();
                String name = raw.substring(raw.lastIndexOf('/') + 1);
                name = name.contains("?") ? name.substring(0, name.indexOf('?')) : name;
                result.add(name);
            }
            if (result.isEmpty()) {
                throw new IllegalArgumentException("No instances found in project '" + policy.getProject() + "'");
            }
        } else {
            String target = policy.getTarget() == null ? "" : policy.getTarget().trim();
            if (target.isBlank()) {
                throw new IllegalArgumentException("Policy has no instance target");
            }
            try {
                incus.metadata("/1.0/instances/" + target + "?project=" + project);
            } catch (Exception ex) {
                throw new IllegalArgumentException("Instance '" + target + "' not found in project '" + policy.getProject() + "'");
            }
            result.add(target);
        }
        return result;
    }

    private void createRecoveryPoint(BackupPolicyEntity policy, String instance) {
        String project = safeName(policy.getProject());
        String instanceName = safeName(instance);
        RecoveryPointEntity point = new RecoveryPointEntity();
        point.setPolicyId(policy.getId());
        point.setInstanceName(instance);
        point.setProject(policy.getProject());
        point.setStatus("running");
        pointRepository.save(point);

        String snapName = "ovb-" + DateTimeFormatter.ofPattern("yyyyMMdd-HHmmss-SSS").format(LocalDateTime.now());
        try {
            Map<String, Object> body = new LinkedHashMap<>();
            body.put("name", snapName);
            body.put("expires_at", OffsetDateTime.now().plusHours(1).toString());
            incus.postAndWait("/1.0/instances/" + instanceName + "/snapshots?project=" + project,
                mapper.writeValueAsString(body));

            Path snapshotDir = Path.of("/var/lib/incus/storage-pools/default/containers-snapshots",
                instanceName, snapName);
            Path archiveFile = createSnapshotArchive(snapshotDir, snapName);

            Path dir = store.resolve(project).resolve(instanceName);
            Files.createDirectories(dir);
            Path targetFile = dir.resolve(snapName + ".tar.gz");
            Files.copy(archiveFile, targetFile, java.nio.file.StandardCopyOption.REPLACE_EXISTING);

            String fingerprint = uploadArchiveAsImage(targetFile, snapName + "-restore.tar.gz", project);

            point.setSnapshotName(snapName);
            point.setArchivePath(targetFile.toString());
            point.setArchiveSize(targetFile.toFile().length());
            point.setStatus("completed");
            point.setCompletedAt(OffsetDateTime.now());
            pointRepository.save(point);

            try {
                incus.deleteAndWait("/1.0/instances/" + instanceName + "/snapshots/" + snapName + "?project=" + project);
            } catch (Exception ignored) {
                // snapshot export already captured the state; keeping the
                // snapshot around is harmless and lets point-in-time stays.
            }
            telemetry.event("backup", "info", "openvcp-manager",
                "Recovery point " + snapName + " for " + instance + " (" + targetFile.toFile().length() + " bytes)",
                policy.getName());
        } catch (Exception ex) {
            point.setStatus("failed");
            point.setError(ex.getMessage());
            pointRepository.save(point);
            throw new RuntimeException("Backup of " + instance + " failed: " + ex.getMessage(), ex);
        }
    }

    private Path createSnapshotArchive(Path snapshotDir, String snapName) throws IOException {
        Path archiveFile = Path.of("/tmp", snapName + ".tar.gz");
        ProcessBuilder pb = new ProcessBuilder("tar", "-czf", archiveFile.toString(),
            "-C", snapshotDir.getParent().toString(), snapshotDir.getFileName().toString());
        pb.redirectErrorStream(true);
        Process p = pb.start();
        try (var fos = new java.io.BufferedOutputStream(new java.io.FileOutputStream(archiveFile.toString()))) {
            byte[] buffer = new byte[8192];
            int len;
            while ((len = p.getInputStream().read(buffer)) > 0) {
                fos.write(buffer, 0, len);
            }
        }
        try {
            p.waitFor();
        } catch (InterruptedException ignored) {
            Thread.currentThread().interrupt();
        }
        return archiveFile;
    }

    private String uploadArchiveAsImage(Path archive, String filename, String project) throws Exception {
        byte[] body = Files.readAllBytes(archive);
        JsonNode response = incus.uploadImage("/1.0/images?project=" + project,
            body, filename);
        return extractFingerprint(response);
    }

    private void enforceRetention(BackupPolicyEntity policy) {
        if (policy.getRetentionCount() < 0) {
            return;
        }
        List<RecoveryPointEntity> points = pointRepository.findByPolicyIdOrderByCreatedAtDesc(policy.getId());
        if (points.size() <= policy.getRetentionCount()) {
            return;
        }
        for (int i = policy.getRetentionCount(); i < points.size(); i++) {
            RecoveryPointEntity old = points.get(i);
            removeArchive(old);
            pointRepository.delete(old);
        }
    }

    /** Restores a recovery point to {@code targetName} (defaults to the original name). */
    public RestoreResult restore(RecoveryPointEntity point, String targetName, boolean overwrite) {
        String target = targetName == null || targetName.isBlank() ? point.getInstanceName() : targetName.trim();
        String project = safeName(point.getProject());
        Path archive = Path.of(point.getArchivePath());
        try {
            if (!Files.exists(archive)) {
                throw new IllegalArgumentException("Recovery point archive is missing on disk");
            }
            if (instanceExists(target, project)) {
                if (!overwrite) {
                    throw new IllegalArgumentException("Instance '" + target
                        + "' already exists in project '" + point.getProject()
                        + "'. Use overwrite to replace it.");
                }
                deleteInstance(target, project);
            }

            String fingerprint = importArchive(archive, target, project);
            String instanceType;
            try {
                JsonNode img = incus.metadata("/1.0/images/" + fingerprint + "?project=" + project);
                instanceType = img.path("type").asText("container");
            } catch (Exception ex) {
                instanceType = "container";
            }

            Map<String, Object> device = new LinkedHashMap<>();
            Map<String, Object> root = new LinkedHashMap<>();
            root.put("type", "disk");
            root.put("path", "/");
            root.put("pool", knownPool());
            device.put("root", root);

            Map<String, Object> payload = new LinkedHashMap<>();
            payload.put("name", target);
            payload.put("type", instanceType);
            payload.put("source", Map.of("type", "image", "fingerprint", fingerprint));
            payload.put("devices", device);
            incus.postAndWait("/1.0/instances?project=" + project, mapper.writeValueAsString(payload));

            try {
                incus.putAndWait("/1.0/instances/" + safeName(target) + "/state?project=" + project,
                    "{\"action\":\"start\"}");
            } catch (Exception ignored) {
                // starting is best-effort after a restore
            }
            try {
                incus.delete("/1.0/images/" + fingerprint + "?project=" + project);
            } catch (Exception ignored) {
            }

            telemetry.event("backup", "info", "openvcp-manager",
                "Restored " + point.getInstanceName() + " to " + target + " (project " + point.getProject() + ")",
                target);
            telemetry.audit("openvcp", "backup-restore", point.getInstanceName() + " -> " + target, "success");
            return new RestoreResult(target, "running", "Restore completed");
        } catch (Exception ex) {
            telemetry.audit("openvcp", "backup-restore", point.getInstanceName() + " -> " + target, "failed");
            return new RestoreResult(target, "failed", ex.getMessage());
        }
    }

    private String importArchive(Path archive, String target, String project) throws Exception {
        byte[] body = Files.readAllBytes(archive);
        JsonNode response = incus.uploadImage("/1.0/images?project=" + project,
            body, target + "-restore.tar.gz");
        return extractFingerprint(response);
    }

    private String extractFingerprint(JsonNode response) throws Exception {
        String sync = response.path("metadata").path("fingerprint").asText("");
        if (!sync.isBlank()) {
            return sync;
        }
        String operation = response.path("operation").asText("");
        if (operation != null && !operation.isBlank()) {
            JsonNode done = incus.waitForOperation(operation);
            String own = done.path("metadata").path("fingerprint").asText("");
            if (!own.isBlank()) {
                return own;
            }
            String single = done.path("result").path("fingerprint").asText("");
            if (!single.isBlank()) {
                return single;
            }
            JsonNode fingerprints = done.path("result").path("fingerprints");
            if (fingerprints.isArray() && fingerprints.size() > 0) {
                return fingerprints.get(0).asText("");
            }
        }
        throw new IllegalArgumentException("Incus accepted the archive but returned no fingerprint");
    }

    private boolean instanceExists(String name, String project) {
        try {
            incus.metadata("/1.0/instances/" + safeName(name) + "?project=" + project);
            return true;
        } catch (Exception ex) {
            return false;
        }
    }

    private void deleteInstance(String name, String project) throws Exception {
        String safe = safeName(name);
        try {
            incus.metadata("/1.0/instances/" + safe + "?project=" + project);
        } catch (Exception notFound) {
            return;
        }
        try {
            incus.putAndWait("/1.0/instances/" + safe + "/state?project=" + project,
                "{\"action\":\"stop\"}");
        } catch (Exception ignored) {
            // already stopped
        }
        try {
            incus.deleteAndWait("/1.0/instances/" + safe + "?project=" + project);
        } catch (Exception ex) {
            throw new IllegalArgumentException("Failed to remove existing instance '" + name + "': " + ex.getMessage());
        }
    }

    /** Deletes a recovery point: archive file, any leftover snapshot, DB row. */
    public void deleteRecoveryPoint(RecoveryPointEntity point) {
        removeArchive(point);
        if (point.getSnapshotName() != null && !point.getSnapshotName().isBlank()) {
            try {
                incus.delete("/1.0/instances/" + safeName(point.getInstanceName())
                    + "/snapshots/" + safeName(point.getSnapshotName()) + "?project=" + safeName(point.getProject()));
            } catch (Exception ignored) {
            }
        }
        pointRepository.delete(point);
    }

    private void removeArchive(RecoveryPointEntity point) {
        if (point.getArchivePath() != null && !point.getArchivePath().isBlank()) {
            try {
                Files.deleteIfExists(Path.of(point.getArchivePath()));
            } catch (Exception ignored) {
            }
        }
    }

    /** Live view of the backup store (used by "Repositories"). */
    public Map<String, Object> storeInfo() {
        Map<String, Object> info = new LinkedHashMap<>();
        info.put("path", store.toString());
        info.put("type", "local");
        info.put("status", "online");
        long total = 0;
        long used = 0;
        try {
            Files.createDirectories(store);
            var fs = Files.getFileStore(store);
            total = fs.getTotalSpace();
            used = fs.getTotalSpace() - fs.getUsableSpace();
        } catch (Exception ignored) {
        }
        info.put("capacity", total);
        info.put("freeSpace", Math.max(total - used, 0));
        info.put("archives", pointRepository.count());
        long bytes = 0;
        for (RecoveryPointEntity p : pointRepository.findAll()) {
            bytes += p.getArchiveSize();
        }
        info.put("backupBytes", bytes);
        return info;
    }

    /** Candidate instances for backup selection across every Incus project. */
    public List<Map<String, Object>> listBackupTargets() throws Exception {
        List<Map<String, Object>> result = new ArrayList<>();
        String[] projects = listProjects();
        for (String project : projects) {
            try {
                JsonNode urls = incus.metadata("/1.0/instances?project=" + project);
                for (JsonNode url : urls) {
                    String raw = url.asText();
                    String name = raw.substring(raw.lastIndexOf('/') + 1);
                    name = name.contains("?") ? name.substring(0, name.indexOf('?')) : name;
                    JsonNode inst = incus.metadata("/1.0/instances/" + name + "?project=" + project);
                    Map<String, Object> item = new LinkedHashMap<>();
                    item.put("id", project + "/" + name);
                    item.put("name", name);
                    item.put("project", project);
                    item.put("type", inst.path("type").asText("container").equals("virtual-machine") ? "vm" : "container");
                    item.put("status", inst.path("status").asText("").toLowerCase());
                    result.add(item);
                }
            } catch (Exception ignored) {
            }
        }
        return result;
    }

    public String[] listProjects() throws Exception {
        List<String> projects = new ArrayList<>();
        projects.add("default");
        JsonNode urls;
        try {
            urls = incus.metadata("/1.0/projects");
        } catch (Exception ex) {
            return projects.toArray(new String[0]);
        }
        for (JsonNode url : urls) {
            String raw = url.asText();
            String name = raw.substring(raw.lastIndexOf('/') + 1);
            if (!"default".equals(name)) {
                projects.add(name);
            }
        }
        return projects.toArray(new String[0]);
    }

    private String knownPool() throws Exception {
        try {
            JsonNode urls = incus.metadata("/1.0/storage-pools");
            String first = null;
            for (JsonNode u : urls) {
                String pool = u.asText().substring(u.asText().lastIndexOf('/') + 1);
                if ("default".equals(pool)) {
                    return pool;
                }
                if (first == null) {
                    first = pool;
                }
            }
            if (first != null) {
                return first;
            }
        } catch (Exception ignored) {
        }
        return "default";
    }

    private String safeName(String value) {
        if (value == null) {
            return "default";
        }
        return value.replaceAll("[^a-zA-Z0-9._-]", "_");
    }

    public record RestoreResult(String instanceName, String status, String message) {
    }
}