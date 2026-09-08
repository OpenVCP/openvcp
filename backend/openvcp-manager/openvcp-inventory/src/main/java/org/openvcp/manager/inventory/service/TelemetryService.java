package org.openvcp.manager.inventory.service;

import org.openvcp.manager.database.entity.AuditLogEntity;
import org.openvcp.manager.database.entity.EventEntity;
import org.openvcp.manager.database.entity.LogEntity;
import org.openvcp.manager.database.entity.TaskEntity;
import org.openvcp.manager.database.repository.AuditLogRepository;
import org.openvcp.manager.database.repository.EventRepository;
import org.openvcp.manager.database.repository.LogRepository;
import org.openvcp.manager.database.repository.TaskRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Records platform telemetry (tasks, events, logs and audit trail) for the UI.
 */
@Service
public class TelemetryService {

    private final TaskRepository taskRepository;
    private final EventRepository eventRepository;
    private final AuditLogRepository auditRepository;
    private final LogRepository logRepository;

    public TelemetryService(TaskRepository taskRepository, EventRepository eventRepository,
                            AuditLogRepository auditRepository, LogRepository logRepository) {
        this.taskRepository = taskRepository;
        this.eventRepository = eventRepository;
        this.auditRepository = auditRepository;
        this.logRepository = logRepository;
    }

    @Transactional
    public void task(String type, String status, int progress, String targetName, String targetType) {
        TaskEntity t = new TaskEntity();
        t.setType(type);
        t.setStatus(status);
        t.setProgress(progress);
        t.setTargetName(targetName);
        t.setTargetType(targetType);
        taskRepository.save(t);
    }

    @Transactional
    public void event(String type, String severity, String source, String message, String targetName) {
        EventEntity e = new EventEntity();
        e.setType(type);
        e.setSeverity(severity);
        e.setSource(source);
        e.setMessage(message);
        e.setTargetName(targetName);
        eventRepository.save(e);
    }

    @Transactional
    public void audit(String actor, String action, String resource, String outcome) {
        AuditLogEntity a = new AuditLogEntity();
        a.setActor(actor);
        a.setAction(action);
        a.setResource(resource);
        a.setOutcome(outcome);
        auditRepository.save(a);
    }

    @Transactional
    public void log(String level, String source, String message) {
        LogEntity l = new LogEntity();
        l.setLevel(level);
        l.setSource(source);
        l.setMessage(message);
        logRepository.save(l);
    }
}
