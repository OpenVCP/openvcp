# Database Data Model

## Entity Relationship Diagram

```
┌─────────────┐       ┌─────────────┐       ┌─────────────┐
│   tenants   │◄──────│  projects   │◄──────│  quotas     │
└──────┬──────┘       └──────┬──────┘       └─────────────┘
       │                     │
       │                     │
┌──────▼──────┐       ┌──────▼──────┐       ┌─────────────┐
│   users     │       │  clusters   │◄──────│  hosts      │
└─────────────┘       └──────┬──────┘       └──────┬──────┘
                             │                     │
              ┌──────────────┼──────────────┐      │
              ▼              ▼              ▼      ▼
        ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌─────────────┐
        │ networks │  │ storage  │  │ instances│  │resource_pool│
        │          │  │ _pools   │  │          │  │             │
        └────┬─────┘  └────┬─────┘  └────┬─────┘  └─────────────┘
             │             │             │
             │             │             ▼
             │             │       ┌──────────┐
             │             │       │ volumes  │
             │             │       └──────────┘
             │             │
             ▼             ▼
        ┌──────────┐  ┌──────────┐
        │ip_pools  │  │snapshots │
        └──────────┘  └──────────┘
```

## Core Tables

### tenants
```sql
CREATE TABLE tenants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL UNIQUE,
    display_name VARCHAR(200),
    description TEXT,
    settings JSONB DEFAULT '{}',
    enabled BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);

CREATE INDEX idx_tenants_name ON tenants(name);
CREATE INDEX idx_tenants_enabled ON tenants(enabled) WHERE enabled;
```

### projects
```sql
CREATE TABLE projects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    display_name VARCHAR(200),
    description TEXT,
    quota_id UUID REFERENCES quotas(id) ON DELETE SET NULL,
    settings JSONB DEFAULT '{}',
    enabled BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    UNIQUE (tenant_id, name)
);

CREATE INDEX idx_projects_tenant ON projects(tenant_id);
```

### users
```sql
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,  -- NULL = global
    username VARCHAR(100) NOT NULL UNIQUE,
    email VARCHAR(255) NOT NULL UNIQUE,
    display_name VARCHAR(200),
    password_hash VARCHAR(255),  -- NULL for OIDC/LDAP users
    source VARCHAR(20) NOT NULL DEFAULT 'local' CHECK (source IN ('local', 'oidc', 'ldap')),
    oidc_subject VARCHAR(255),  -- For OIDC users
    ldap_dn VARCHAR(255),       -- For LDAP users
    enabled BOOLEAN DEFAULT true,
    mfa_enabled BOOLEAN DEFAULT false,
    mfa_secret VARCHAR(255),
    last_login_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);

CREATE INDEX idx_users_tenant ON users(tenant_id);
CREATE INDEX idx_users_email ON users(email);
```

### roles
```sql
CREATE TABLE roles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,  -- NULL = global role
    name VARCHAR(100) NOT NULL,
    display_name VARCHAR(200),
    description TEXT,
    is_system BOOLEAN DEFAULT false,  -- System roles cannot be deleted
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE (tenant_id, name)
);

-- Global system roles: admin, operator, viewer
-- Tenant-scoped roles: tenant-admin, project-admin, etc.
```

### permissions
```sql
CREATE TABLE permissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL UNIQUE,  -- e.g., "instance:create", "network:manage"
    display_name VARCHAR(200),
    description TEXT,
    resource_type VARCHAR(50),  -- instance, network, storage, cluster, host, etc.
    action VARCHAR(50),         -- create, read, update, delete, console, migrate
    scope VARCHAR(20) DEFAULT 'project' CHECK (scope IN ('global', 'tenant', 'project')),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Examples:
-- instance:create (project)
-- instance:read (project)
-- instance:update (project)
-- instance:delete (project)
-- instance:console (project)
-- instance:migrate (project)
-- network:manage (project)
-- storage:manage (project)
-- cluster:manage (tenant)
-- host:manage (tenant)
-- user:manage (tenant)
-- role:manage (tenant)
```

### role_permissions
```sql
CREATE TABLE role_permissions (
    role_id UUID NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    permission_id UUID NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
    PRIMARY KEY (role_id, permission_id)
);
```

### user_roles
```sql
CREATE TABLE user_roles (
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role_id UUID NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    project_id UUID REFERENCES projects(id) ON DELETE CASCADE,  -- NULL = tenant/global scope
    tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,    -- For tenant-scoped roles
    assigned_by UUID REFERENCES users(id),
    assigned_at TIMESTAMPTZ DEFAULT NOW(),
    expires_at TIMESTAMPTZ,  -- Optional expiration
    PRIMARY KEY (user_id, role_id, project_id, tenant_id)
);
```

### policies (ABAC - future)
```sql
CREATE TABLE policies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    policy_json JSONB NOT NULL,  -- Cedar/OPA policy document
    enabled BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
```

### clusters
```sql
CREATE TABLE clusters (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    display_name VARCHAR(200),
    description TEXT,
    ha_enabled BOOLEAN DEFAULT true,
    fencing_enabled BOOLEAN DEFAULT false,
    settings JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    UNIQUE (tenant_id, name)
);
```

### hosts
```sql
CREATE TABLE hosts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    cluster_id UUID NOT NULL REFERENCES clusters(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    display_name VARCHAR(200),
    fqdn VARCHAR(255),
    management_ip INET NOT NULL,
    data_ips INET[],  -- Additional IPs for tenant traffic
    zone VARCHAR(50),  -- Failure zone
    status VARCHAR(30) NOT NULL DEFAULT 'unknown' CHECK (status IN ('unknown', 'online', 'offline', 'maintenance', 'error')),
    cpu_cores INTEGER,
    cpu_threads INTEGER,
    memory_bytes BIGINT,
    labels JSONB DEFAULT '{}',
    agent_version VARCHAR(50),
    incus_version VARCHAR(50),
    last_heartbeat_at TIMESTAMPTZ,
    registered_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    UNIQUE (cluster_id, name)
);

CREATE INDEX idx_hosts_cluster ON hosts(cluster_id);
CREATE INDEX idx_hosts_status ON hosts(status);
CREATE INDEX idx_hosts_zone ON hosts(zone);
```

### resource_pools
```sql
CREATE TABLE resource_pools (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    cluster_id UUID NOT NULL REFERENCES clusters(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    cpu_allocation_ratio DECIMAL(4,2) DEFAULT 4.0,  -- vCPU : pCPU
    memory_allocation_ratio DECIMAL(4,2) DEFAULT 1.0,
    reserved_cpu_cores INTEGER DEFAULT 0,
    reserved_memory_bytes BIGINT DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE (cluster_id, name)
);
```

### instances (polymorphic: VM or Container)
```sql
CREATE TABLE instances (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    cluster_id UUID NOT NULL REFERENCES clusters(id) ON DELETE CASCADE,
    host_id UUID REFERENCES hosts(id) ON DELETE SET NULL,
    resource_pool_id UUID REFERENCES resource_pools(id) ON DELETE SET NULL,
    name VARCHAR(200) NOT NULL,
    display_name VARCHAR(200),
    description TEXT,
    type VARCHAR(30) NOT NULL CHECK (type IN ('virtual-machine', 'container')),
    status VARCHAR(30) NOT NULL DEFAULT 'stopped' CHECK (status IN ('running', 'stopped', 'starting', 'stopping', 'paused', 'error', 'unknown')),
    power_state VARCHAR(20) DEFAULT 'off',  -- on, off, paused
    config JSONB DEFAULT '{}',              -- Incus config overrides
    devices JSONB DEFAULT '{}',             -- Incus devices (nics, disks, etc.)
    profiles JSONB DEFAULT '[]',            -- Incus profiles
    resources JSONB DEFAULT '{}',           -- {cpu: 4, memory: 8192, disk: 100}
    incus_project VARCHAR(100) NOT NULL,    -- Incus project name
    incus_fingerprint VARCHAR(64),          -- Image fingerprint
    cloud_init TEXT,                        -- User-data for cloud-init
    metadata JSONB DEFAULT '{}',            -- Custom metadata
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    started_at TIMESTAMPTZ,
    stopped_at TIMESTAMPTZ,
    UNIQUE (project_id, name)
);

CREATE INDEX idx_instances_project ON instances(project_id);
CREATE INDEX idx_instances_host ON instances(host_id);
CREATE INDEX idx_instances_status ON instances(status);
CREATE INDEX idx_instances_type ON instances(type);
```

### images
```sql
CREATE TABLE images (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    project_id UUID REFERENCES projects(id) ON DELETE CASCADE,  -- NULL = tenant-wide
    name VARCHAR(200) NOT NULL,
    display_name VARCHAR(200),
    description TEXT,
    type VARCHAR(30) NOT NULL CHECK (type IN ('virtual-machine', 'container')),
    source_url TEXT,                    -- Original source
    source_fingerprint VARCHAR(64),     -- Incus image fingerprint
    architecture VARCHAR(20) DEFAULT 'x86_64',
    size_bytes BIGINT,
    os_name VARCHAR(100),
    os_version VARCHAR(50),
    os_variant VARCHAR(50),
    cloud_init_support BOOLEAN DEFAULT true,
    tags JSONB DEFAULT '[]',
    is_public BOOLEAN DEFAULT false,
    auto_update BOOLEAN DEFAULT false,
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    expires_at TIMESTAMPTZ,
    UNIQUE (tenant_id, project_id, name)
);
```

### templates
```sql
CREATE TABLE templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
    name VARCHAR(200) NOT NULL,
    display_name VARCHAR(200),
    description TEXT,
    image_id UUID NOT NULL REFERENCES images(id),
    default_resources JSONB DEFAULT '{}',  -- {cpu: 2, memory: 4096, disk: 50}
    default_networks JSONB DEFAULT '[]',   -- [{name: "default", type: "bridge"}]
    default_storage_pool_id UUID REFERENCES storage_pools(id),
    cloud_init_template TEXT,              -- Template with variables
    variables JSONB DEFAULT '{}',          -- Variable definitions for UI
    is_default BOOLEAN DEFAULT false,
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);
```

### networks
```sql
CREATE TABLE networks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    project_id UUID REFERENCES projects(id) ON DELETE CASCADE,  -- NULL = tenant-wide
    cluster_id UUID NOT NULL REFERENCES clusters(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    display_name VARCHAR(200),
    description TEXT,
    type VARCHAR(30) NOT NULL CHECK (type IN ('bridge', 'vlan', 'vxlan', 'ovn', 'physical')),
    vlan_id INTEGER,                    -- For VLAN type
    vxlan_vni INTEGER,                  -- For VXLAN type
    vxlan_group VARCHAR(50),            -- Multicast group
    bridge_name VARCHAR(50),            -- Linux bridge name
    mtu INTEGER DEFAULT 1500,
    ipv4_cidr CIDR,                     -- CIDR type (PostgreSQL)
    ipv6_cidr CIDR,
    gateway_ipv4 INET,
    gateway_ipv6 INET,
    dns_servers INET[],
    dns_domain VARCHAR(255),
    dhcp_enabled BOOLEAN DEFAULT true,
    dhcp_range_start INET,
    dhcp_range_end INET,
    ovn_logical_switch UUID,            -- OVN logical switch UUID
    security_groups JSONB DEFAULT '[]', -- Attached security group IDs
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    UNIQUE (tenant_id, project_id, name)
);

-- CIDR type requires: CREATE EXTENSION IF NOT EXISTS "cidr";
```

### ip_pools
```sql
CREATE TABLE ip_pools (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    network_id UUID NOT NULL REFERENCES networks(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    cidr CIDR NOT NULL,
    gateway INET,
    start_ip INET NOT NULL,
    end_ip INET NOT NULL,
    vlan_id INTEGER,                    -- For VLAN sub-pools
    purpose VARCHAR(50) DEFAULT 'instance',  -- instance, gateway, vip, reserved
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE (network_id, name)
);
```

### ip_allocations
```sql
CREATE TABLE ip_allocations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ip_pool_id UUID NOT NULL REFERENCES ip_pools(id) ON DELETE CASCADE,
    ip_address INET NOT NULL,
    instance_id UUID REFERENCES instances(id) ON DELETE SET NULL,
    network_interface_id UUID,          -- Reference to instance NIC
    mac_address MACADDR,
    hostname VARCHAR(255),
    allocated_at TIMESTAMPTZ DEFAULT NOW(),
    released_at TIMESTAMPTZ,
    UNIQUE (ip_pool_id, ip_address)
);

CREATE INDEX idx_ip_allocations_instance ON ip_allocations(instance_id);
CREATE INDEX idx_ip_allocations_active ON ip_allocations(ip_pool_id) WHERE released_at IS NULL;
```

### security_groups
```sql
CREATE TABLE security_groups (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    rules JSONB DEFAULT '[]',  -- [{direction, protocol, port_range, source, action}]
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    UNIQUE (tenant_id, project_id, name)
);

-- Rules format:
-- [
--   {"direction": "ingress", "protocol": "tcp", "port_min": 80, "port_max": 80, "source": "0.0.0.0/0", "action": "allow"},
--   {"direction": "egress", "protocol": "any", "source": "0.0.0.0/0", "action": "allow"}
-- ]
```

### storage_pools
```sql
CREATE TABLE storage_pools (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    cluster_id UUID NOT NULL REFERENCES clusters(id) ON DELETE CASCADE,
    host_id UUID REFERENCES hosts(id) ON DELETE SET NULL,  -- NULL = cluster-wide (Ceph)
    name VARCHAR(100) NOT NULL,
    display_name VARCHAR(200),
    description TEXT,
    driver VARCHAR(30) NOT NULL CHECK (driver IN ('dir', 'lvm', 'lvmthin', 'zfs', 'ceph', 'btrfs', 'cephfs', 'lvmcluster')),
    config JSONB DEFAULT '{}',     -- Driver-specific config (source, volume.group, etc.)
    total_bytes BIGINT,
    used_bytes BIGINT,
    status VARCHAR(30) DEFAULT 'unknown',
    is_default BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    UNIQUE (cluster_id, name)
);
```

### volumes
```sql
CREATE TABLE volumes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    storage_pool_id UUID NOT NULL REFERENCES storage_pools(id) ON DELETE CASCADE,
    instance_id UUID REFERENCES instances(id) ON DELETE SET NULL,
    name VARCHAR(200) NOT NULL,
    description TEXT,
    type VARCHAR(30) NOT NULL CHECK (type IN ('block', 'filesystem', 'iso')),
    size_bytes BIGINT NOT NULL,
    content_type VARCHAR(50),  -- rootfs, data, iso, backup
    filesystem VARCHAR(20),    -- ext4, xfs, btrfs, etc.
    iops_limit INTEGER,
    bytes_limit INTEGER,
    status VARCHAR(30) DEFAULT 'creating',
    source_volume_id UUID REFERENCES volumes(id),  -- For clones
    source_snapshot_id UUID REFERENCES snapshots(id),
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    UNIQUE (storage_pool_id, name)
);
```

### snapshots
```sql
CREATE TABLE snapshots (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    volume_id UUID REFERENCES volumes(id) ON DELETE CASCADE,
    instance_id UUID REFERENCES instances(id) ON DELETE CASCADE,  -- For instance snapshots
    name VARCHAR(200) NOT NULL,
    description TEXT,
    stateful BOOLEAN DEFAULT false,  -- Includes memory state (VM only)
    size_bytes BIGINT,
    status VARCHAR(30) DEFAULT 'creating',
    expires_at TIMESTAMPTZ,
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);
```

### backups
```sql
CREATE TABLE backups (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    volume_id UUID REFERENCES volumes(id) ON DELETE SET NULL,
    instance_id UUID REFERENCES instances(id) ON DELETE SET NULL,
    storage_pool_id UUID REFERENCES storage_pools(id) ON DELETE SET NULL,
    name VARCHAR(200) NOT NULL,
    description TEXT,
    type VARCHAR(20) CHECK (type IN ('full', 'incremental')),
    size_bytes BIGINT,
    checksum VARCHAR(128),  -- SHA256
    status VARCHAR(30) DEFAULT 'creating',
    location TEXT,          -- Path/URL in backup target
    encryption_key_id UUID, -- Reference to key in Vault
    schedule_id UUID REFERENCES backup_schedules(id),
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    completed_at TIMESTAMPTZ,
    deleted_at TIMESTAMPTZ
);
```

### tasks
```sql
CREATE TABLE tasks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
    type VARCHAR(100) NOT NULL,  -- create-instance, delete-volume, migrate, etc.
    target_type VARCHAR(50),     -- instance, volume, network, host, cluster
    target_id UUID,              -- Resource ID
    target_name VARCHAR(200),
    status VARCHAR(30) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'running', 'success', 'failed', 'cancelled', 'retrying')),
    priority INTEGER DEFAULT 0,
    input JSONB DEFAULT '{}',
    output JSONB DEFAULT '{}',
    error TEXT,
    progress INTEGER DEFAULT 0,  -- 0-100
    current_step VARCHAR(200),
    total_steps INTEGER,
    started_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    parent_task_id UUID REFERENCES tasks(id)  -- For sub-tasks
);

CREATE INDEX idx_tasks_tenant ON tasks(tenant_id);
CREATE INDEX idx_tasks_project ON tasks(project_id);
CREATE INDEX idx_tasks_status ON tasks(status);
CREATE INDEX idx_tasks_target ON tasks(target_type, target_id);
```

### task_logs
```sql
CREATE TABLE task_logs (
    id BIGSERIAL PRIMARY KEY,
    task_id UUID NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    timestamp TIMESTAMPTZ DEFAULT NOW(),
    level VARCHAR(10) NOT NULL CHECK (level IN ('debug', 'info', 'warn', 'error')),
    message TEXT NOT NULL,
    source VARCHAR(50),  -- manager, agent, incus
    step VARCHAR(200)
);

CREATE INDEX idx_task_logs_task ON task_logs(task_id);
CREATE INDEX idx_task_logs_timestamp ON task_logs(timestamp);
```

### events
```sql
CREATE TABLE events (
    id BIGSERIAL PRIMARY KEY,
    tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
    project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
    type VARCHAR(100) NOT NULL,  -- instance.created, host.offline, task.failed, etc.
    severity VARCHAR(20) NOT NULL DEFAULT 'info' CHECK (severity IN ('debug', 'info', 'warning', 'error', 'critical')),
    source VARCHAR(50) NOT NULL,  -- manager, agent, incus, user
    actor_id UUID REFERENCES users(id),  -- User who triggered (if applicable)
    target_type VARCHAR(50),     -- instance, host, network, etc.
    target_id UUID,
    target_name VARCHAR(200),
    message TEXT NOT NULL,
    metadata JSONB DEFAULT '{}',
    correlation_id UUID,         -- Links related events
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_events_tenant ON events(tenant_id);
CREATE INDEX idx_events_project ON events(project_id);
CREATE INDEX idx_events_type ON events(type);
CREATE INDEX idx_events_target ON events(target_type, target_id);
CREATE INDEX idx_events_created ON events(created_at DESC);
CREATE INDEX idx_events_correlation ON events(correlation_id);
```

### alarms
```sql
CREATE TABLE alarms (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
    type VARCHAR(100) NOT NULL,  -- host.cpu.high, instance.memory.low, storage.full, etc.
    severity VARCHAR(20) NOT NULL CHECK (severity IN ('warning', 'critical')),
    source VARCHAR(50) NOT NULL,
    target_type VARCHAR(50),
    target_id UUID,
    target_name VARCHAR(200),
    message TEXT NOT NULL,
    value JSONB,                 -- Current metric value
    threshold JSONB,             -- Threshold that triggered
    status VARCHAR(20) DEFAULT 'firing' CHECK (status IN ('firing', 'acknowledged', 'resolved')),
    acknowledged_by UUID REFERENCES users(id),
    acknowledged_at TIMESTAMPTZ,
    resolved_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_alarms_status ON alarms(status);
CREATE INDEX idx_alarms_target ON alarms(target_type, target_id);
```

### settings
```sql
CREATE TABLE settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,  -- NULL = global
    project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
    key VARCHAR(200) NOT NULL,
    value JSONB NOT NULL,
    description TEXT,
    is_sensitive BOOLEAN DEFAULT false,  -- Encrypted at rest
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE (tenant_id, project_id, key)
);
```

### audit_log (immutable)
```sql
CREATE TABLE audit_log (
    id BIGSERIAL PRIMARY KEY,
    timestamp TIMESTAMPTZ DEFAULT NOW(),
    tenant_id UUID REFERENCES tenants(id),
    user_id UUID REFERENCES users(id),
    action VARCHAR(100) NOT NULL,  -- create, update, delete, login, permission_change
    resource_type VARCHAR(50),
    resource_id UUID,
    resource_name VARCHAR(200),
    old_values JSONB,
    new_values JSONB,
    ip_address INET,
    user_agent TEXT,
    request_id UUID,  -- Correlation ID from request header
    result VARCHAR(20) CHECK (result IN ('success', 'failure', 'partial'))
);

CREATE INDEX idx_audit_tenant ON audit_log(tenant_id);
CREATE INDEX idx_audit_user ON audit_log(user_id);
CREATE INDEX idx_audit_resource ON audit_log(resource_type, resource_id);
CREATE INDEX idx_audit_timestamp ON audit_log(timestamp DESC);
CREATE INDEX idx_audit_request ON audit_log(request_id);
```

## Row-Level Security (RLS)

```sql
-- Enable RLS on all tenant-scoped tables
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE instances ENABLE ROW LEVEL SECURITY;
ALTER TABLE networks ENABLE ROW LEVEL SECURITY;
-- ... all tenant-scoped tables

-- Policy function
CREATE OR REPLACE FUNCTION current_tenant_id() RETURNS UUID AS $$
BEGIN
    RETURN current_setting('app.current_tenant_id', true)::UUID;
EXCEPTION WHEN OTHERS THEN
    RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Example policy
CREATE POLICY tenant_isolation ON instances
    USING (tenant_id = current_tenant_id())
    WITH CHECK (tenant_id = current_tenant_id());

-- Application sets context on each transaction:
-- SET LOCAL app.current_tenant_id = '...';
```

## Migrations (Flyway)

```
src/main/resources/db/migration/
├── V1.0.0__initial_schema.sql
├── V1.0.1__add_rls_policies.sql
├── V1.1.0__add_network_ipam.sql
├── V1.1.1__add_storage_snapshots.sql
├── V1.2.0__add_backup_schedules.sql
├── V1.2.1__add_security_groups.sql
└── V1.3.0__add_policies_abac.sql
```

Naming: `V{major}.{minor}.{patch}__{description}.sql`
Repeatable: `R__{description}.sql` (views, functions)