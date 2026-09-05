# OpenVCP UI — Roadmap de Funcionalidades (pendentes)

> Documento de design/planejamento dos recursos ainda não implementados,
> derivado de `containers.md`. Cada seção descreve escopo, API e modelo de dados.
> Os itens já implementados (ciclo de vida de instâncias + snapshots) estão
> marcados com ✅.

## ✅ Instâncias — Containers & VMs (implementado)

- Actions: Power On, Power Off, Restart, Reset, Delete (via Incus).
- Create Container / Create VM (modal, imagem por alias/fingerprint).
- Snapshot com nome + expiração (TTL) e gerenciamento (listar/restaurar/apagar).
- API: `POST /api/v1/instances`, `POST /{name}/{start|stop|restart|reset|delete}`,
  `POST /{name}/snapshots`, `GET /{name}/snapshots`,
  `POST /{name}/snapshots/{snap}/restore`, `DELETE /{name}/snapshots/{snap}`.
- Banco: tabela `snapshot` (metadados de retenção); Incus executa o snapshot físico.

## Infrastructure — Hosts (`/infrastructure/hosts`)

- **CONFIG**: editar configuração do host (zona, limites, labels) — API
  `PUT /api/v1/hosts/{id}` (persistência em PostgreSQL).
- **REBOOT**: reiniciar o host (via Incus `PUT /1.0/instances/{name}/state` ou
  comando no host) — `POST /api/v1/hosts/{id}/reboot`.
- **REGISTER HOST**: registrar um novo compute node — `POST /api/v1/hosts`
  (validação de agente/incus, gera token de onboarding).
- **Zones**: criar/gerenciar zonas de disponibilidade — tabela `zone`
  (id, name, description, hosts) + API `/api/v1/zones` (CRUD).

## Infrastructure — Storage (`/infrastructure/storage`)

- Exibir pools reais: **`openvcp-nfs`** (storage do próprio host) e
  **`openvcp-ceph`** (distribuído para workloads).
- **Volumes**: listar/criar/apagar volumes de cada pool —
  `GET/POST/DELETE /api/v1/storage-pools/{pool}/volumes`.
- Modelo: tabela `storage_pool` (id, name, driver, total_bytes, used_bytes,
  status) e `volume` (id, pool, name, size, path, used_by).

## Infrastructure — Networks (`/infrastructure/networks`)

- **DETAILS**: detalhar uma rede (interfaces, CIDR, bridge, MTU, instâncias).
- **Criar rede virtual** no Incus — `POST /api/v1/networks` (bridge/OVN).
- **Manipular interfaces do host** — listar/modificar `ens*`, `openvcpbr0`, etc.
- **Fase 1**: Incus → Linux Bridge (workloads locais).
- **Fase 2**: Incus → OVN (rede distribuída entre Host 01 / Host 02) —
  componente futuro **`openvcp-ovs`**.
- Modelo: tabela `network` (id, name, type, cidr, parent, managed, status).

## Resources — VDCs (`/resources/vdcs`)

- Desenvolver **frontend + backend + integração com banco**.
- VDC = agrupamento lógico de recursos por tenant (pools, quotas, limites).
- API: `GET/POST/PUT/DELETE /api/v1/vdcs`, `GET /api/v1/vdcs/{id}/usage`.
- Modelo: tabelas `vdc`, `vdc_quota`, `vdc_member` (tenants/hosts).

## Operations — Tasks / Statistics / Logs / Audit (`/operations/tasks`)

- Consumir dados do **`openvcp-observability`**:
  stack **Go + OpenTelemetry + Prometheus** monitorando todos os componentes.
- **Recent Tasks**: operações assíncronas (origem: reconciler/scheduler).
- **Statistics**: métricas agregadas (hosts, VMs, containers, capacidade).
- **Logs**: logs agregados (via OpenTelemetry collector).
- **Audit**: trilha de auditoria de ações administrativas.
- Modelo: `task` (id, type, status, progress, target, created_at, error),
  `audit_log` (id, actor, action, resource, outcome, created_at).

## Snapshot (detalhado — `snapfunc.md`)

- Criar/listar/restaurar/apagar/renomear snapshots.
- Snapshot manual e automático (agendamento/retention).
- Expiração automática: Incus recebe `expires_at`; OpenVCP mantém metadados.
- Recursos por storage: ZFS, LVM, Ceph; incrementais dependem do driver.
- Política conceitual: diário (manter 7), semanal (manter 4), mensal (manter 12).
- Arquitetura: OpenVCP controla a operação e guarda metadados no PostgreSQL;
  Incus executa o snapshot no storage.
