# Inventário estático do Manager

Base 471296f com alterações locais em 19/12/2026. Caminhos relativos a backend/openvcp-manager. O marcador † identifica fontes não rastreadas. Métodos e caminhos extraídos das anotações Spring, sem verificar DTOs, autorização ou respostas em execução.

## AuthController

```text
POST /api/v1/auth/login
POST /api/v1/auth/change-password
```

## UserController

```text
GET /api/v1/users
POST /api/v1/users
GET /api/v1/users/roles
GET /api/v1/users/groups
POST /api/v1/users/groups
DELETE /api/v1/users/groups/{id}
PUT /api/v1/users/{id}
PATCH /api/v1/users/{id}/enabled
DELETE /api/v1/users/{id}
```

## ApiKeyController

```text
GET /api/v1/api-keys
POST /api/v1/api-keys
DELETE /api/v1/api-keys/{id}
```

## AuditController

```text
GET /api/v1/audit
```

## BackupController

```text
GET /api/v1/backup/overview
GET /api/v1/backup/health
GET /api/v1/backup/metrics
GET /api/v1/backup/repositories
GET /api/v1/backup/instances
GET /api/v1/backup/policies
GET /api/v1/backup/policies/{id}
POST /api/v1/backup/policies
PUT /api/v1/backup/policies/{id}
DELETE /api/v1/backup/policies/{id}
POST /api/v1/backup/policies/{id}/clone
POST /api/v1/backup/policies/{id}/run
GET /api/v1/backup/recovery-points
DELETE /api/v1/backup/recovery-points/{id}
GET /api/v1/backup/recovery-points/{id}/download
POST /api/v1/backup/recovery-points/{id}/restore
POST /api/v1/backup/dr/restore
GET /api/v1/backup/dr/overview
```

## CephController †

```text
GET /api/v1/ceph/status
GET /api/v1/ceph/osd/tree
GET /api/v1/ceph/mon
GET /api/v1/ceph/health
```

## ClusterController

```text
GET /api/v1/clusters
POST /api/v1/clusters
PUT /api/v1/clusters/{id}
DELETE /api/v1/clusters/{id}
```

## ComputeController

```text
GET /api/v1/compute
```

## DashboardController

```text
GET /api/v1/dashboard/stats
```

## DatacenterController

```text
GET /api/v1/datacenters
POST /api/v1/datacenters
PUT /api/v1/datacenters/{id}
DELETE /api/v1/datacenters/{id}
```

## DiskController †

```text
GET /api/v1/disks
GET /api/v1/disks/{device}
POST /api/v1/disks/{device}/wipe
POST /api/v1/disks/{device}/format
POST /api/v1/disks/{device}/partition
POST /api/v1/disks/{device}/zfs-pool
POST /api/v1/disks/raid
```

## EventController

```text
GET /api/v1/events
```

## FirewallController

```text
GET /api/v1/networks/{name}/firewall
PUT /api/v1/networks/{name}/firewall
DELETE /api/v1/networks/{name}/firewall
```

## HostController

```text
GET /api/v1/hosts
GET /api/v1/hosts/{name}
POST /api/v1/hosts
PUT /api/v1/hosts/{name}
DELETE /api/v1/hosts/{name}
POST /api/v1/hosts/{name}/reboot
POST /api/v1/hosts/{name}/reset
```

## ImageController

```text
GET /api/v1/images
```

## InstanceController

```text
GET /api/v1/instances
GET /api/v1/instances/{name}
POST /api/v1/instances
PUT /api/v1/instances/{name}
POST /api/v1/instances/{name}/start
POST /api/v1/instances/{name}/stop
POST /api/v1/instances/{name}/restart
POST /api/v1/instances/{name}/reset
POST /api/v1/instances/{name}/delete
POST /api/v1/instances/{name}/clone
POST /api/v1/instances/{name}/rename
GET /api/v1/instances/{name}/state
```

## IntegrationController

```text
GET /api/v1/integrations
GET /api/v1/integrations/{id}
POST /api/v1/integrations
PUT /api/v1/integrations/{id}
POST /api/v1/integrations/{id}/test
GET /api/v1/integrations/{id}/datastores
DELETE /api/v1/integrations/{id}
```

## IpAddressController

```text
GET /api/v1/ips
```

## KubernetesClusterController

```text
GET /api/v1/kubernetes/clusters
POST /api/v1/kubernetes/clusters
GET /api/v1/kubernetes/clusters/{id}
POST /api/v1/kubernetes/clusters/{id}/provision
DELETE /api/v1/kubernetes/clusters/{id}
GET /api/v1/kubernetes/clusters/{id}/pools
POST /api/v1/kubernetes/clusters/{id}/pools
DELETE /api/v1/kubernetes/clusters/pools/{poolId}
GET /api/v1/kubernetes/clusters/{id}/nodes
POST /api/v1/kubernetes/clusters/{id}/nodes
DELETE /api/v1/kubernetes/clusters/nodes/{nodeId}
```

## LogController

```text
GET /api/v1/logs
```

## LogsController †

```text
GET /api/v1/journal/journal
GET /api/v1/journal/files
```

## MemoryController

```text
GET /api/v1/memory
```

## MetricsController

```text
GET /api/v1/metrics
GET /api/v1/metrics/latest
```

## MountsController †

```text
GET /api/v1/mounts
POST /api/v1/mounts
DELETE /api/v1/mounts/{target}
GET /api/v1/mounts/fstab
PUT /api/v1/mounts/fstab
```

## NetworkController

```text
GET /api/v1/networks
GET /api/v1/networks/interfaces
GET /api/v1/networks/{name}
POST /api/v1/networks
PUT /api/v1/networks/{name}
POST /api/v1/networks/{name}/bond
DELETE /api/v1/networks/{name}
POST /api/v1/networks/interfaces/{name}/state
GET /api/v1/networks/routes
POST /api/v1/networks/routes
DELETE /api/v1/networks/routes/{destination}
```

## ObservabilityController

```text
GET /api/v1/observability/metrics
POST /api/v1/observability/metrics/query
GET /api/v1/observability/instances
GET /api/v1/observability/repositories
GET /api/v1/observability/alerts
GET /api/v1/observability/health/live
GET /api/v1/observability/health/live/
GET /api/v1/observability/health/ready
GET /api/v1/observability/health/ready/
GET /api/v1/observability/health
GET /api/v1/observability/health/
```

## PackagesController †

```text
GET /api/v1/packages
GET /api/v1/packages/{name}
POST /api/v1/packages/{name}/install
DELETE /api/v1/packages/{name}
POST /api/v1/packages/{name}/update
POST /api/v1/packages/update
GET /api/v1/packages/repos
```

## ProfileController

```text
GET /api/v1/profiles
```

## QuotaController

```text
GET /api/v1/quotas
```

## ResourcePoolController

```text
GET /api/v1/resource-pools
```

## RoleController

```text
GET /api/v1/roles
POST /api/v1/roles
DELETE /api/v1/roles/{id}
```

## RoutingController

```text
GET /api/v1/routing
PUT /api/v1/routing
DELETE /api/v1/routing
```

## SchedulesController †

```text
GET /api/v1/cron
POST /api/v1/cron
DELETE /api/v1/cron
```

## ServicesController

```text
GET /api/v1/services
POST /api/v1/services/{name}/{action}
```

## SnapshotController

```text
GET /api/v1/instances/{name}/snapshots
POST /api/v1/instances/{name}/snapshots
POST /api/v1/instances/{name}/snapshots/{snap}/restore
DELETE /api/v1/instances/{name}/snapshots/{snap}
```

## StoragePoolController

```text
GET /api/v1/storage-pools
GET /api/v1/storage-pools/{name}
POST /api/v1/storage-pools
PUT /api/v1/storage-pools/{name}
DELETE /api/v1/storage-pools/{name}
GET /api/v1/storage-pools/{name}/resources
```

## SystemController †

```text
GET /api/v1/system
GET /api/v1/system/processes
POST /api/v1/system/processes/{pid}/signal
PUT /api/v1/system/hostname
GET /api/v1/system/timezone
PUT /api/v1/system/timezone
GET /api/v1/system/sysctl/{key}
PUT /api/v1/system/sysctl
```

## TaskController

```text
GET /api/v1/tasks
GET /api/v1/tasks/statistics
```

## TemplateController

```text
GET /api/v1/templates
POST /api/v1/templates/upload
GET /api/v1/templates/{fingerprint}/download
POST /api/v1/templates/{fingerprint}/aliases
DELETE /api/v1/templates/{fingerprint}
```

## TenantController

```text
GET /api/v1/tenants
GET /api/v1/tenants/{id}
POST /api/v1/tenants
PUT /api/v1/tenants/{id}
DELETE /api/v1/tenants/{id}
```

## UsersController †

```text
GET /api/v1/system/users
POST /api/v1/system/users
PUT /api/v1/system/users/{username}
DELETE /api/v1/system/users/{username}
GET /api/v1/system/users/{username}/sshkeys
POST /api/v1/system/users/{username}/sshkeys
DELETE /api/v1/system/users/{username}/sshkeys
```

## VdcController

```text
GET /api/v1/vdcs
POST /api/v1/vdcs
PUT /api/v1/vdcs/{id}
DELETE /api/v1/vdcs/{id}
POST /api/v1/vdcs/{id}/recalculate
```

## VdcResourceController

```text
POST /api/v1/vdcs/{id}/project
GET /api/v1/vdcs/{id}/project
GET /api/v1/vdcs/{id}/project/instances
POST /api/v1/vdcs/{id}/project/instances
GET /api/v1/vdcs/{id}/project/networks
POST /api/v1/vdcs/{id}/project/networks
POST /api/v1/vdcs/{id}/project/instances/{name}/{action}
DELETE /api/v1/vdcs/{id}/project/instances/{name}
DELETE /api/v1/vdcs/{id}/project/networks/{name}
DELETE /api/v1/vdcs/{id}/project
GET /api/v1/vdcs/{id}/project/usage
POST /api/v1/vdcs/{id}/project/router
```

## VolumeController

```text
GET /api/v1/storage-pools/{pool}/volumes
POST /api/v1/storage-pools/{pool}/volumes
DELETE /api/v1/storage-pools/{pool}/volumes/{name}
```

## ZfsController †

```text
GET /api/v1/zfs/pools
GET /api/v1/zfs/datasets
GET /api/v1/zfs/datasets/{name}/properties
POST /api/v1/zfs/datasets
DELETE /api/v1/zfs/datasets/{name}
PUT /api/v1/zfs/datasets/{name}
POST /api/v1/zfs/snapshots
DELETE /api/v1/zfs/snapshots/{dataset}
GET /api/v1/zfs/snapshots
```

## ZoneController

```text
GET /api/v1/zones
POST /api/v1/zones
PUT /api/v1/zones/{id}
DELETE /api/v1/zones/{id}
```

## Módulos Maven

Dependências diretas declaradas, sem resolver escopos, herança ou transitivas. A lista de classes inclui interfaces e records por nome de arquivo.

### openvcp-manager

Dependências — nenhuma direta

### openvcp-api-gateway

Dependências — openvcp-common, openvcp-database, openvcp-auth, openvcp-rbac, openvcp-inventory, openvcp-scheduler, openvcp-cluster, openvcp-storage, openvcp-network, openvcp-tasks, openvcp-events, openvcp-reconciler, spring-boot-starter-web, spring-boot-starter-websocket, spring-boot-starter-actuator, spring-boot-starter-validation, springdoc-openapi-starter-webmvc-ui, micrometer-registry-prometheus, micrometer-tracing-bridge-brave, zipkin-reporter-brave

Fontes — OpenVcpManagerApplication

### openvcp-auth

Dependências — openvcp-common, openvcp-database, spring-boot-starter-security, spring-boot-starter-oauth2-resource-server, spring-boot-starter-oauth2-client, spring-security-ldap, nimbus-jose-jwt, jjwt-api, jjwt-impl, jjwt-jackson

Fontes — AuthController, JwtAuthenticationFilter, JwtService, JwtProperties, PasswordEncoderConfig, ChangePasswordRequest, LoginRequest, LoginResponse, UserController, UserSummaryDto

### openvcp-cluster

Dependências — openvcp-common, openvcp-database, openvcp-inventory, spring-boot-starter, spring-data-redis

### openvcp-common

Dependências — spring-boot-starter, spring-boot-starter-validation, spring-boot-starter-web, mapstruct, lombok, jackson-datatype-jsr310

### openvcp-database

Dependências — openvcp-common, spring-boot-starter-data-jpa, spring-boot-starter-jdbc, postgresql, flyway-core, flyway-database-postgresql, hibernate-core, mapstruct, lombok

Fontes — ApiKeyEntity, AuditLogEntity, BackupPolicyEntity, ClusterEntity, DatacenterEntity, EventEntity, HostEntity, IntegrationEntity, KubernetesClusterEntity, KubernetesNodeEntity, KubernetesNodePoolEntity, LogEntity, RecoveryPointEntity, RoleEntity, SnapshotEntity, StoragePoolEntity, TaskEntity, TenantEntity, UserEntity, UserGroupEntity, VdcEntity, ZoneEntity, ApiKeyRepository, AuditLogRepository, BackupPolicyRepository, ClusterRepository, DatacenterRepository, EventRepository, HostRepository, IntegrationRepository, KubernetesClusterRepository, KubernetesNodePoolRepository, KubernetesNodeRepository, LogRepository, RecoveryPointRepository, RoleRepository, SnapshotRepository, StoragePoolRepository, TaskRepository, TenantRepository, UserGroupRepository, UserRepository, VdcRepository, ZoneRepository

### openvcp-events

Dependências — openvcp-common, openvcp-database, spring-boot-starter, spring-data-redis

### openvcp-integration-tests

Dependências — openvcp-api-gateway, spring-boot-starter-test, spring-boot-starter-web, testcontainers, postgresql, redis, junit-jupiter, junit-jupiter, assertj-core, mockito-junit-jupiter

### openvcp-inventory

Dependências — openvcp-common, openvcp-database, openvcp-auth, spring-boot-starter-cache, spring-boot-starter-websocket, spring-data-redis

Fontes — IncusProperties, KubernetesProperties, WebSocketConfig, ApiKeyController, AuditController, BackupController, CephController†, ClusterController, ComputeController, ConsoleWebSocketHandler, DashboardController, DatacenterController, DiskController†, EventController, FirewallController, HostController, ImageController, InstanceController, IntegrationController, IpAddressController, KubernetesClusterController, LogController, LogsController†, MemoryController, MetricsController, MountsController†, NetworkController, ObservabilityController, PackagesController†, ProfileController, QuotaController, ResourcePoolController, RoleController, RoutingController, SchedulesController†, ServicesController, SnapshotController, StoragePoolController, SystemController†, TaskController, TemplateController, TenantController, UsersController†, VdcController, VdcResourceController, VolumeController, ZfsController†, ZoneController, BackupScheduler, IncusClient, KubernetesClusterService, KubernetesProvisioningService, OpenVcpBackupEngine, OsCommandRunner†, PbsClient, ResourceAuditService, TelemetryService

### openvcp-network

Dependências — openvcp-common, openvcp-database, openvcp-inventory, spring-boot-starter

### openvcp-rbac

Dependências — openvcp-common, openvcp-database, openvcp-auth, spring-boot-starter-aop, spring-security-acl

### openvcp-reconciler

Dependências — openvcp-common, openvcp-database, openvcp-inventory, openvcp-tasks, spring-boot-starter, spring-data-redis

### openvcp-scheduler

Dependências — openvcp-common, openvcp-database, openvcp-inventory, spring-boot-starter

### openvcp-storage

Dependências — openvcp-common, openvcp-database, openvcp-inventory, spring-boot-starter

### openvcp-tasks

Dependências — openvcp-common, openvcp-database, spring-boot-starter, spring-boot-starter-websocket, spring-data-redis

## Acoplamento Java ao Incus

Referências textuais a Incus ou /1.0/. A lista inclui comentários. Os métodos indicam chamadas sobre campos incus ou incusClient.

- BackupPolicyEntity
- HostEntity
- KubernetesClusterEntity
- KubernetesNodeEntity
- KubernetesNodePoolEntity
- RecoveryPointEntity
- SnapshotEntity
- KubernetesNodeRepository
- SnapshotRepository
- IncusProperties
- KubernetesProperties
- ConsoleWebSocketHandler baseUrl, post, sslContext
- DashboardController metadata
- HostController metadata, metadataFor, patch, sslContext
- ImageController metadata
- InstanceController delete, metadata, patch, post, postAndWait, put, serverName
- KubernetesClusterController
- NetworkController deleteAndWait, metadata, postAndWait, put
- ProfileController metadata
- SnapshotController delete, metadata, path, postAndWait, put
- StoragePoolController delete, metadata, post, put
- TemplateController delete, metadata, patch, post, rawGet, uploadImage, waitForOperation
- VdcController metadata
- VdcResourceController deleteAndWait, metadata, postAndWait, put, putAndWait
- VolumeController delete, metadata, post
- ZfsController†
- IncusClient
- KubernetesClusterService metadata
- KubernetesProvisioningService exec, metadata, postAndWait, putAndWait, uploadFile
- OpenVcpBackupEngine delete, deleteAndWait, metadata, postAndWait, putAndWait, uploadImage, waitForOperation
- ResourceAuditService metadata

## Flyway

Tabelas citadas em CREATE TABLE e ALTER TABLE, sem executar SQL.

- V1__create_users_table.sql users, roles, user_roles
- V2__seed_bootstrap_admin.sql
- V3__create_snapshot_table.sql snapshot
- V4__create_platform_tables.sql vdc, api_key, integration, task, event, roles
- V5__create_audit_log_table.sql audit_log
- V6__create_log_table.sql log_entry
- V7__upgrade_vdc.sql vdc
- V8__create_host_table.sql host
- V9__create_zone_cluster_tables.sql zones, clusters
- V10__host_connection.sql host
- V11__create_storage_pool_table.sql storage_pool
- V12__create_user_groups.sql user_group, user_group_member
- V13__add_vdc_usage_tracking.sql vdc
- V14__create_tenant_table.sql tenant
- V15__add_pbs_integration_fields.sql integration
- V16__add_vdc_project.sql vdc
- V17__create_datacenter_table.sql datacenter
- V18__add_pbs_credentials.sql integration
- V19__add_zone_datacenter.sql zones
- V20__create_backup_tables.sql backup_policy, recovery_point
- V21__add_recovery_point_image_fingerprint.sql recovery_point
- V22__create_kubernetes_tables.sql kubernetes_cluster, kubernetes_node_pool, kubernetes_node
