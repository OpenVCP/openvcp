package org.openvcp.manager.inventory.service;

import org.openvcp.manager.database.entity.BackupPolicyEntity;
import org.openvcp.manager.database.repository.BackupPolicyRepository;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.scheduling.support.CronExpression;
import org.springframework.stereotype.Component;

import java.time.OffsetDateTime;
import java.util.List;

/**
 * Drives {@code openvcp-backup}: every 30 seconds it evaluates every enabled
 * policy and schedules a run for those whose interval or cron fired.
 *
 * <p>OpenVCP runs the DR backup engine inside the dedicated {@code openvcp-backup}
 * LXC (its own side of the platform). On the primary manager this scheduler is
 * disabled via {@code openvcp.backup.scheduler-enabled=false} so a single owner
 * drives backups against the shared metadata database.
 */
@Component
@ConditionalOnProperty(name = "openvcp.backup.scheduler-enabled", havingValue = "true", matchIfMissing = true)
public class BackupScheduler {

    private final BackupPolicyRepository policyRepository;
    private final OpenVcpBackupEngine engine;

    public BackupScheduler(BackupPolicyRepository policyRepository, OpenVcpBackupEngine engine) {
        this.policyRepository = policyRepository;
        this.engine = engine;
    }

    @Scheduled(fixedDelayString = "${openvcp.backup.poll-interval-ms:30000}", initialDelay = 15000)
    public void pollDuePolicies() {
        List<BackupPolicyEntity> policies = policyRepository.findByEnabledTrue();
        OffsetDateTime now = OffsetDateTime.now();
        for (BackupPolicyEntity policy : policies) {
            if ("running".equals(policy.getStatus())) {
                continue;
            }
            if (isDue(policy, now)) {
                engine.startPolicyAsync(policy);
            }
        }
    }

    private boolean isDue(BackupPolicyEntity policy, OffsetDateTime now) {
        OffsetDateTime base = policy.getLastRunAt();
        if (base == null) {
            base = policy.getCreatedAt();
        }
        if (base == null) {
            base = now.minusMinutes(policy.getIntervalMinutes());
        }
        OffsetDateTime next;
        if (policy.getCron() != null && !policy.getCron().isBlank()) {
            try {
                OffsetDateTime nextCron = CronExpression.parse(policy.getCron()).next(base);
                next = nextCron == null ? base.plusMinutes(policy.getIntervalMinutes()) : nextCron;
            } catch (Exception ex) {
                next = base.plusMinutes(policy.getIntervalMinutes());
            }
        } else {
            next = base.plusMinutes(Math.max(policy.getIntervalMinutes(), 1));
        }
        return !next.isAfter(now);
    }
}