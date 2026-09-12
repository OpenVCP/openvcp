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
@Table(name = "integration")
@Getter
@Setter
@NoArgsConstructor
public class IntegrationEntity {

    @Id
    @GeneratedValue
    private UUID id;

    @Column(nullable = false, length = 128)
    private String name;

    @Column(length = 64)
    private String type;

    @Column(length = 255)
    private String endpoint;

    @Column(length = 32)
    private String status = "connected";

    // PBS-specific fields
    @Column(name = "pbs_server", length = 255)
    private String pbsServer;

    @Column(name = "pbs_user", length = 128)
    private String pbsUser;

    @Column(name = "pbs_datastore", length = 128)
    private String pbsDatastore;

    @Column(name = "pbs_fingerprint", length = 255)
    private String pbsFingerprint;

    @Column(name = "pbs_api_token", length = 255)
    private String pbsApiToken;

    @Column(name = "pbs_secret", length = 512)
    private String pbsSecret;

    @Column(name = "last_tested_at")
    private OffsetDateTime lastTestedAt;

    @Column(name = "created_at", insertable = false, updatable = false)
    private OffsetDateTime createdAt;
}
