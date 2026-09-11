package org.openvcp.manager.database.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OneToOne;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "tenant")
@Getter
@Setter
@NoArgsConstructor
public class TenantEntity {

    @Id
    @GeneratedValue
    private UUID id;

    @Column(nullable = false, unique = true, length = 128)
    private String name;

    @Column(length = 500)
    private String description;

    @Column(length = 128, unique = true)
    private String externalId;

    @Column(length = 32)
    private String status = "active";

    @OneToOne
    @JoinColumn(name = "vdc_id", referencedColumnName = "id")
    private VdcEntity vdc;

    @Column(name = "created_at", insertable = false, updatable = false)
    private OffsetDateTime createdAt;
}