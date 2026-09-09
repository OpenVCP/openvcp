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
@Table(name = "host")
@Getter
@Setter
@NoArgsConstructor
public class HostEntity {

    @Id
    @GeneratedValue
    private UUID id;

    @Column(nullable = false, unique = true, length = 128)
    private String name;

    @Column(name = "incus_url", length = 255)
    private String incusUrl;

    @Column(name = "management_ip", length = 64)
    private String managementIp;

    @Column
    private int port = 8445;

    @Column(name = "ssh_username", length = 64)
    private String sshUsername;

    @Column(name = "auth_type", length = 16)
    private String authType = "ssh-key";

    @Column(name = "auth_secret", length = 4000)
    private String authSecret;

    @Column(length = 128)
    private String zone = "default";

    @Column(length = 500)
    private String description;

    @Column(length = 32)
    private String status = "registered";

    @Column(name = "cpu_cores")
    private int cpuCores;

    @Column(name = "cpu_threads")
    private int cpuThreads;

    @Column(name = "memory_bytes")
    private long memoryBytes;

    @Column(name = "agent_version", length = 64)
    private String agentVersion;

    @Column(name = "engine_version", length = 64)
    private String engineVersion;

    @Column(name = "registered_at", insertable = false, updatable = false)
    private OffsetDateTime registeredAt;
}