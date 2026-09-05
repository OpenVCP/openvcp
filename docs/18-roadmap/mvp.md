# MVP Scope

## Definition of Done for MVP

A feature is MVP-complete when:
- [ ] Code implemented and merged to `main`
- [ ] Unit tests > 80% coverage for new code
- [ ] Integration tests pass (Testcontainers)
- [ ] API documented in OpenAPI spec
- [ ] UI consumes real API (no mock data)
- [ ] Deployed to test environment
- [ ] Manual QA passed

## MVP Features

### 1. Control Plane (Manager)
| Feature | API Endpoints | UI | Tests |
|---------|---------------|-----|-------|
| Health | `GET /actuator/health` | Dashboard status | Unit + Integration |
| Auth (local) | `POST /auth/login`, `POST /auth/refresh` | Login page | Unit |
| Tenants | CRUD `/tenants` | Tenant list, create | Unit + Integration |
| Projects | CRUD `/tenants/{t}/projects` | Project list, create | Unit + Integration |
| Clusters | CRUD `/tenants/{t}/clusters` | Cluster list, detail | Unit + Integration |
| Hosts | CRUD `/clusters/{c}/hosts` | Host list, detail, register | Unit + Integration |
| Instances (VM) | CRUD `/projects/{p}/instances` | VM list, detail, create wizard, console | Unit + Integration |
| Instances (Container) | CRUD `/projects/{p}/instances` | Container list, detail, create wizard, exec | Unit + Integration |
| Images | CRUD `/projects/{p}/images` | Image list, import | Unit + Integration |
| Tasks | `GET /tasks`, `GET /tasks/{id}`, WS `/tasks/{id}/stream` | Task list, detail, progress | Unit + Integration |
| Events | `GET /events` | Event log | Unit + Integration |

### 2. Data Plane (Agent)
| Feature | gRPC Methods | Tests |
|---------|--------------|-------|
| Registration | `RegisterHost`, `Heartbeat` | Unit + Integration |
| Instance Lifecycle | `CreateInstance`, `StartInstance`, `StopInstance`, `DeleteInstance`, `GetInstance`, `ListInstances` | Unit + Integration |
| Console | `GetConsole` | Manual |
| Images | `ImportImage`, `DeleteImage` | Unit |
| Metrics | `GetMetrics`, `SubscribeMetrics` | Unit |

### 3. Virtualization Engine (Incus)
| Feature | Configuration |
|---------|---------------|
| VM (QEMU/KVM) | UEFI, secure boot, virtio, cloud-init |
| Container (LXC) | Unprivileged, nested, resource limits |
| Images | Remote (images.linuxcontainers.org), local |
| Profiles | Default + custom per template |
| Projects | One per OpenVCP Project |
| Clustering | 3+ nodes for HA |

### 4. Networking (MVP: Bridge Only)
| Feature | Implementation |
|---------|----------------|
| Bridge Network | Linux bridge (`incusbr0`), DHCP via dnsmasq |
| IPAM | Simple allocation from pool (sequential) |
| External Connectivity | NAT via bridge, or routed with host gateway |

### 5. Storage (MVP: Dir Pool Only)
| Feature | Implementation |
|---------|----------------|
| Dir Pool | `/var/lib/incus/storage-pools/default` |
| Volumes | Created on instance create, deleted on instance delete |
| Snapshots | Instance snapshots (dir driver supports) |

### 6. Frontend (UI)
| Page | Components | Data Source |
|------|------------|-------------|
| Login | Form, validation | `/auth/login` |
| Dashboard | Stats cards, resource charts, recent tasks, alarms | `/tenants`, `/tasks`, `/events`, `/metrics` |
| Infrastructure → Hosts | Table, detail drawer, actions (maintenance, reboot) | `/clusters/{c}/hosts` |
| Workloads → VMs | Table, detail tabs (overview, performance, console, snapshots), create wizard | `/projects/{p}/instances?type=virtual-machine` |
| Workloads → Containers | Table, detail tabs (overview, exec, logs), create wizard | `/projects/{p}/instances?type=container` |
| Workloads → Images | Grid, import modal | `/projects/{p}/images` |
| Operations → Tasks | Table with filters, detail with progress stream | `/tasks`, WS `/tasks/{id}/stream` |
| Operations → Events | Table with filters, severity badges | `/events` |
| Administration → Users | Table, create/edit modal, role assignment | `/tenants/{t}/users` |
| Administration → Settings | Forms for global config | `/settings` |

### 7. Appliance
| Component | Version |
|-----------|---------|
| Base OS | Rocky Linux 10 Minimal |
| Kernel | 6.6 LTS |
| Incus | Latest stable |
| Java | 21 (Temurin) |
| PostgreSQL | 16 |
| Redis | 7 |
| Manager | Built from source |
| Agent | Built from source |

### 8. CI/CD
| Pipeline | Stages |
|----------|--------|
| Backend | Compile → Unit Test → Integration Test → Package → Docker Build |
| Frontend | Install → Lint → TypeCheck → Unit Test → Build |
| Agent | Build → Test → Vet → Binary → Container |
| Security | Dependency Scan → SAST → Secret Scan → Container Scan |
| Release | Tag → Build All → Sign → Publish Artifacts → GitHub Release |

---

## Out of Scope for MVP

- Multi-tenancy RBAC (only global admin/operator/viewer)
- OIDC/LDAP (local users only)
- HA (single Manager, single Agent per host)
- Fencing
- VLAN/VXLAN/OVN networks
- LVM/ZFS/Ceph storage
- Live migration
- GitOps reconciliation
- Terraform Provider
- CLI (basic `curl`/API only)
- Advanced observability (Loki, Tempo, Grafana dashboards)
- Backup scheduling
- Quotas
- Audit logging (basic events only)
- Custom templates (hardcoded defaults)

---

## MVP Acceptance Criteria

### Functional
1. Admin can log in to UI
2. Admin can create tenant → project → cluster
3. Admin can register host (Agent auto-registers)
4. User can create VM from template (Ubuntu 24.04)
5. VM gets IP via DHCP, reaches internet
6. User can start/stop/restart/delete VM
7. User can open VGA console (WebSocket)
8. User can create Container from image
9. User can exec into Container
10. All operations show real-time progress in Tasks page
11. Events page shows all operations
12. Appliance ISO boots and configures automatically

### Non-Functional
- API p95 latency < 200ms for CRUD
- Instance create (from template) < 60s
- Console latency < 100ms (LAN)
- Manager memory < 2GB idle
- Agent memory < 100MB idle
- Zero mock data in production code paths
- All secrets externalized

---

## MVP Test Plan

### Unit Tests (Target: >80% coverage)
- Manager: Services, controllers, mappers, validators
- Agent: Incus client, task engine, network/storage managers
- UI: Components, hooks, services, stores

### Integration Tests
- Manager + PostgreSQL + Redis (Testcontainers)
- Agent + Incus (Testcontainers with Incus image)
- Manager ↔ Agent gRPC (Testcontainers)
- Full stack: Manager + Agent + Incus + DB + Redis

### E2E Tests (Playwright)
1. Login → Dashboard loads
2. Create tenant → project → cluster
3. Register host (simulated)
4. Create VM → wait for RUNNING → console → stop → delete
5. Create Container → exec → stop → delete
6. Verify tasks, events populated

### Performance Tests (k6)
- 100 concurrent VM creates
- 1000 concurrent API requests
- 100 WebSocket connections

---

## MVP Release Checklist

- [ ] All MVP features merged
- [ ] All tests pass in CI
- [ ] Security scan clean
- [ ] Appliance ISO builds and boots
- [ ] Documentation complete (install, API, architecture)
- [ ] CHANGELOG.md updated
- [ ] Version tagged (v0.1.0)
- [ ] GitHub Release created with artifacts
- [ ] Announcement drafted