package org.openvcp.manager.database.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "task")
@Getter
@Setter
@NoArgsConstructor
public class TaskEntity {

    @Id
    @GeneratedValue
    private UUID id;

    @Column(length = 128)
    private String type;

    @Column(length = 32)
    private String status = "pending";

    private int progress;

    @Column(name = "target_name", length = 128)
    private String targetName;

    @Column(name = "target_type", length = 64)
    private String targetType;

    @Column(length = 500)
    private String error;

    @Column(name = "created_at", insertable = false, updatable = false)
    private OffsetDateTime createdAt;
}
