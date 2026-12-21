# Migração incremental do Java

Este documento registra a retirada progressiva do backend Spring Boot sem
quebrar os contratos consumidos pelo frontend. O Java permanece como caminho
de compatibilidade até que cada rota tenha uma implementação nativa testada.

## Inventário de controladores já cobertos

| Contrato legado | Implementação nativa | Estado |
| --- | --- | --- |
| `GET /api/v1/networks` | Engine Rust `fabric::inventory("networks")` + API Go | IMPLEMENTED; controller Java removido |
| `GET /api/v1/networks/interfaces` | Engine Rust via `ip -j` + API Go | IMPLEMENTED |
| `GET /api/v1/networks/routes` | Engine Rust via netlink/`ip -j` + API Go | IMPLEMENTED |
| `GET /api/v1/networks/{name}` | filtro no inventário nativo | IMPLEMENTED |
| `POST/DELETE /api/v1/networks` | driver Bridge Rust, confirmação e auditoria | IMPLEMENTED (escopo local); controller Java removido |
| `GET /api/v1/disks[/{device}]` | inventário `lsblk` no Engine Rust | IMPLEMENTED (somente leitura) |
| `PUT /api/v1/networks/interfaces/{name}` | `set-mtu` no socket privado do Engine | IMPLEMENTED |
| `POST /api/v1/networks/interfaces/{name}/state` | `set-state` no socket privado do Engine | IMPLEMENTED |
| `GET /api/v1/audit` | Store PostgreSQL + API Go | IMPLEMENTED; controller Java removido |
| `GET /api/v1/events` | Store PostgreSQL + API Go | IMPLEMENTED; controller Java removido |
| `GET /api/v1/tasks` e `/statistics` | Store PostgreSQL + API Go | IMPLEMENTED; controller Java removido |
| `/api/v1/metrics` proxy | Engine Rust/serviço Go de observabilidade | Java removido; proxy legado estava incompatível |
| Tenants, VDCs, recursos de projeto e quotas | OpenCCP Go | Controllers Java removidos do OpenVCP por separação de domínio |
| `GET /api/v1/memory` | Engine Rust `metrics-json` + API Go | IMPLEMENTED; controller Java removido |
| `GET /api/v1/compute` | Engine Rust `metrics-json` + API Go | IMPLEMENTED; controller Java removido |
| `GET /api/v1/storage-pools/{name}/resources` | Engine Rust `pool-resources` + API Go | IMPLEMENTED para pools locais; StoragePool Java ainda preservado |
| `GET/POST /api/v1/services` | Engine Rust OpenRC + API Go | IMPLEMENTED; controller Java removido |
| `GET/POST/DELETE /api/v1/packages[/{name}]` | Engine Rust APK + API Go | IMPLEMENTED; controller Java removido |
| `GET /api/v1/system` | Engine Rust procfs + API Go | IMPLEMENTED somente leitura; System Java ainda preservado |
| `GET /api/v1/system/processes` | Engine Rust `ps` + API Go | IMPLEMENTED somente leitura; System Java ainda preservado |
| `GET/PUT /api/v1/system/sysctl` | Engine Rust procfs/sysctl + API Go | IMPLEMENTED; System Java ainda preservado para demais mutações |
| `PUT /api/v1/system/hostname` | Engine Rust `hostname` + API Go | IMPLEMENTED; System Java ainda preservado para demais mutações |
| `GET/PUT /api/v1/system/timezone` | Engine Rust zoneinfo + API Go | IMPLEMENTED; System Java ainda preservado para sinais |
| `GET /api/v1/machines[/{name}]` | Engine Rust VMM (`machines`, `machine-info`) + API Go | IMPLEMENTED para inventário nativo; InstanceController Java preservado para mutações ainda sem paridade |
| `POST/DELETE /api/v1/machines` e `POST /api/v1/machines/{name}/{action}` | Manager Go auditado → Engine Rust (`machine create/start/stop/shutdown/pause/cont/delete`) | IMPLEMENTED para ciclo de vida nativo; InstanceController Java preservado como fallback de contratos ainda não cobertos |
| `status container` e `container/container-info` | Runtime Rust com shim C restrito à API liblxc | IMPLEMENTED quando compilado com `--features lxc`; sem fallback Incus |
| `GET/POST /api/v1/containers[/{name}/{action}]` | Runtime liblxc Rust + Manager Go auditado | IMPLEMENTED para inventário, perfil e start/shutdown/force-stop; remoção de rootfs ainda bloqueada por segurança |
| `POST /api/v1/containers/{name}/exec` | `attach_run_wait` liblxc com allowlist no Engine Rust | IMPLEMENTED somente para diagnósticos `hostname`, `id`, `uptime` e `ps`; sem shell ou programa arbitrário |
| `GET /api/v1/storage-capabilities` | Engine Rust `storage::capabilities` + Manager Go | IMPLEMENTED; capacidades declaradas sem prometer snapshot, clone, shared ou encryption inexistentes |
| `GET/POST/PUT/DELETE /api/v1/storage-pools/{pool}/volumes[/{name}]` | Directory Storage Rust com arquivos RAW protegidos + Manager Go auditado | IMPLEMENTED para criação, inventário, expansão e remoção de volumes locais; redução, snapshots e discos de sistema continuam bloqueados |
| Estado de máquinas no inventário | QMP `query-status` no Engine Rust | IMPLEMENTED; sockets ausentes retornam `stopped` e sockets ativos reportam o estado real |
| `POST /api/v1/machines/{name}/restart` | QMP `system_reset` + Manager Go auditado | IMPLEMENTED |
| `GET/POST/DELETE /api/v1/machines/{name}/snapshots[/{snapshot}]` | Cópia offline protegida do RAW no Engine Rust + Manager Go | IMPLEMENTED somente com máquina parada e disco RAW; sem snapshot online/incremental |
| `GET /api/v1/images` | Engine Rust image store (`/usr/share/openvcp/images`) + Manager Go | IMPLEMENTED para imagens de VM instaladas; sem dependência de catálogo Incus |
| `DELETE /api/v1/images/{name}` | Engine Rust remove imagem local protegendo manifests de VM + Manager Go | IMPLEMENTED com confirmação e auditoria; upload, aliases e imagens remotas continuam pendentes |
| `GET /api/v1/hosts/{name}` | Control Plane Go filtra o inventário real do host | IMPLEMENTED; registro, atualização e ações de host ainda permanecem críticos |
| `GET /api/v1/hosts[/{name}]` | Engine Rust `system` + Manager Go enriquecem o host local com CPU, memória, Alpine, kernel e estado live | IMPLEMENTED para o host local; hosts remotos exigem agente mTLS nativo |
| `POST/PUT/DELETE /api/v1/hosts[/{name}]` | Persistência nativa PostgreSQL pelo Control Plane Go, com validação, RBAC e confirmação de remoção | IMPLEMENTED para cadastro administrativo |
| `POST /api/v1/hosts/{name}/{reboot|reset}` | Engine Rust com allowlist, confirmação, validação do host local e auditoria Go | IMPLEMENTED somente para o host local; ações remotas dependem de agente mTLS |
| `POST /api/v1/instances/{name}/rename` | Engine Rust renomeia manifest e disco RAW somente com a VM parada, com confirmação e auditoria Go | IMPLEMENTED para VMs nativas |
| `POST /api/v1/instances/{name}/{start|stop|restart|reset}`, `POST .../delete`, `GET .../{name}` | Manager Go tenta primeiro o VMM Rust e encaminha para liblxc Rust quando o workload é container | IMPLEMENTED para containers LXC previamente provisionados |
| `GET/POST /api/v1/roles`, `DELETE /api/v1/roles/{id}` | RBAC nativo do Control Plane Go sobre PostgreSQL | IMPLEMENTED; roles builtin não podem ser removidas |
| `GET/POST /api/v1/clusters`, `PUT/DELETE /api/v1/clusters/{id}` | Control Plane Go com migration PostgreSQL versionada e hosts em JSONB | IMPLEMENTED; integração de quorum e fencing continua futura |
| `GET/POST /api/v1/api-keys`, `DELETE /api/v1/api-keys/{id}` | JWT Go assinado com chave do Manager, hash SHA-256 persistido e revogação PostgreSQL | IMPLEMENTED; token é exibido somente na criação |
| `WS /ws/console/{name}` | Proxy WebSocket Go autenticado para o socket Unix de console do Engine Rust | IMPLEMENTED para consoles de VMs nativas |
| `GET/PUT/DELETE /api/v1/firewall/networks/{name}` | Engine Rust valida, persiste e aplica regras nftables com auditoria Go | IMPLEMENTED no endpoint nativo; rota Java antiga permanece como compatibilidade temporária |
| `PUT /api/v1/storage-pools/{name}` | Engine Rust atualiza metadados do pool com sidecar atômico protegido | IMPLEMENTED para pools nativos de diretório |
| `POST /api/v1/machines/{name}/clone` | Cópia offline de manifest/disco pelo Engine Rust + Manager Go auditado | IMPLEMENTED somente com origem parada; sem clone online ou incremental |
| `GET /api/v1/instances[/{name}]` | Visão combinada nativa de VMs Rust e containers liblxc + aliases Go | IMPLEMENTED somente leitura e com filtro `type`; mutações do InstanceController ainda estão em migração |
| `POST /api/v1/instances` | Manager Go → VMM Rust (`machine create`) | IMPLEMENTED para `type=virtual-machine` com campos nativos e confirmação; configuração Incus avançada e criação de container por imagem continuam bloqueadas |
| `POST /api/v1/instances/{name}/{start|stop|restart|reset}`, `POST .../delete`, `POST .../clone`, `GET .../state` | Aliases Manager Go para ciclo de vida, clone e estado do VMM Rust | IMPLEMENTED para VMs nativas; rename, update de configuração e dispositivos Incus continuam pendentes |
| `PUT /api/v1/instances/{name}` | Manifest Rust atualizado atomicamente pelo Manager Go | IMPLEMENTED somente para vCPU/memória de VM parada; opções Incus, dispositivos e rename não são aceitos |
| Console serial de VM | Segundo canal Unix no QEMU + comando Engine `machine-console` | IMPLEMENTED para uso interno do appliance; sem exposição pública HTTP |
| `GET /api/v1/firewall` | Engine Rust `nft -j list ruleset` + Manager Go | IMPLEMENTED somente leitura; mutações aguardam compilador nftables validado |
| `GET /api/v1/mounts` | Engine Rust `/proc/self/mountinfo` + Manager Go | IMPLEMENTED somente leitura; mount/umount continuam fora do contrato |
| `GET /api/v1/routing` | Engine Rust `ip -j route show` + Manager Go | IMPLEMENTED somente leitura do kernel; BGP/EVPN/FRR permanece não implementado |
| `GET /api/v1/ceph/{operation}` | Engine Rust `ceph -f json` + Manager Go | IMPLEMENTED somente leitura quando Ceph está instalado; ausência retorna indisponível |
| `GET /api/v1/zfs/{operation}` | Engine Rust `zpool`/`zfs` + Manager Go | IMPLEMENTED somente leitura quando ZFS está instalado; mutações permanecem bloqueadas |
| Sistema completo | Engine Rust + API Go | Contrato completo migrado; `SystemController.java` não é mais necessário |

## Fronteira de segurança

O Manager Go valida nome, estado, faixa de MTU, confirmação e autorização
`ADMIN`. O Engine Rust recebe somente comandos de vocabulário fixo pelo socket
Unix privado; não recebe comandos shell, caminhos, uplinks ou rotas fornecidos
por clientes. Cada mutação gera eventos de auditoria `requested` e `updated`.
Loopback é recusado. O papel SQL aceita apenas os alvos e resultados previstos.

## O que ainda não foi migrado

- DHCP, DNS, NAT, VLAN, bond, VXLAN, OVS/OVN e rotas mutáveis continuam
  `NOT_IMPLEMENTED` no driver nativo. O antigo controlador Java/Incus não deve
  ser tratado como evidência de suporte Alpine.
- Mutação de discos, RAID, ZFS e formatação permanece deliberadamente fora da
  API nativa até existir paridade de proteção de disco e testes destrutivos
  isolados.
- Os demais controllers Spring Boot precisam de uma matriz de contrato e
  implementação Go/Rust própria antes de serem removidos do reator Maven.

## Critério para remover um controlador Java

1. Contrato OpenAPI atualizado e teste de compatibilidade.
2. Implementação nativa sem dependência de Incus.
3. Testes unitários, de autorização e de erro em Alpine/musl.
4. Evidência de boot do appliance e auditoria persistida.
5. Remoção do controller somente em um commit separado e reversível.

## Controladores removidos

- `ImageController.java` foi removido neste lote. O contrato de leitura de
  imagens de VM está coberto pelo Engine Rust e pelo Manager Go, com validação
  do repositório protegido. Catálogo de imagens LXC continua fora do escopo.
- `VolumeController.java` foi removido após o Directory Storage Rust e o
  Manager Go cobrirem inventário, criação, expansão segura e remoção de
  volumes RAW. O contrato nativo recusa redução; pools NFS, Ceph, ZFS e
  snapshots continuam sob a fronteira de `StoragePoolController`.
- `SnapshotController.java` foi removido após o VMM Rust cobrir snapshots RAW
  offline e o Manager Go publicar as rotas `/machines/.../snapshots`, além dos
  aliases compatíveis `/instances/.../snapshots`. Snapshots online, QCOW2 e
  incrementais continuam explicitamente fora do contrato.

- `NetworkController.java` foi removido em `refactor/openvcp-v2` após a API Go e
  o Engine Rust cobrirem o inventário, bridge local, rotas de leitura, MTU,
  estado de interface e remoção protegida. O restante dos controladores Java
  ainda não foi removido porque continua dependendo de Incus ou de contratos
  sem paridade nativa.
- `AuditController.java`, `EventController.java` e `TaskController.java` foram
  removidos no lote seguinte. Os contratos de leitura são servidos pelo
  Manager Go com o mesmo envelope `data`, limites de 1–500 e consultas SQL
  parametrizadas.
- `MetricsController.java` foi removido por ser somente um proxy Spring para
  observabilidade e por expor uma rota incompatível com o contrato Gin atual.
  Métricas do host são coletadas nativamente por `openvcp-engine metrics`; as
  consultas históricas continuam no appliance de observabilidade Go.
- `TenantController.java`, `VdcController.java`, `VdcResourceController.java` e
  `QuotaController.java` foram removidos do OpenVCP. Esses endpoints pertencem
  ao OpenCCP conforme `pt/openccp.md`; o OpenVCP continua responsável apenas
  pela infraestrutura e pelos workloads do cluster. O esqueleto Go do OpenCCP
  mantém os contratos correspondentes como `NOT_IMPLEMENTED`, sem inventar
  dados ou executar cargas de clientes.
- `MemoryController.java` e `ComputeController.java` só agregavam valores do
  serviço Java e não eram uma fonte confiável do host. O Engine Rust agora
  produz uma amostra estruturada única de `/proc` (`metrics-json`), consumida
  pelos endpoints Go `/memory` e `/compute`; ambos os controllers Java foram
  removidos somente depois dos testes desse contrato.
- O Engine Rust agora lê capacidade dos pools de diretório locais com
  `pool-resources`; a rota Go é compatível com `/resources`. `StoragePoolController.java`
  continua presente porque criação/update, NFS, Ceph e metadados persistentes
  ainda não possuem paridade nativa completa.
- `ServicesController.java` foi removido somente após o módulo Rust `services`
  substituir `systemctl` por OpenRC, limitar serviços e ações por allowlist e
  integrar auditoria no Manager Go. O serviço Java era incompatível com Alpine.
- O Engine Rust inventaria e altera pacotes pelo APK (`packages`, `package`,
  `package-action`, `package-update-all`). A API exige `confirm: true`, valida
  nomes e registra auditoria antes/depois. `PackagesController.java` foi
  removido após os testes do contrato Alpine.
- O Engine Rust agora expõe o inventário `/system` (hostname, kernel, CPU,
  carga, memória e uptime) sem `bash`, `systemctl` ou `hostnamectl`. As
  mutações de hostname, timezone, sysctl, processos e sinais ainda precisam
  de implementação Rust auditada antes da remoção de `SystemController.java`.
- `ProfileController.java` foi removido: era exclusivamente um catálogo de
  perfis Incus. O Engine nativo não repassa esse conceito nem mantém uma
  dependência Incus.
- `DatacenterController.java` e `ZoneController.java` foram removidos do
  OpenVCP. Regiões e zonas de disponibilidade pertencem à hierarquia OpenCCP;
  o OpenVCP mantém apenas inventário de hosts e clusters de virtualização.
- `ResourcePoolController.java` foi removido do OpenVCP; pools comerciais e de
  capacidade de tenants pertencem ao OpenCCP. O scheduler OpenVCP continua
  usando sua própria visão nativa de nodes e reservas.
- `KubernetesClusterController.java` foi removido: Kubernetes as a Service é
  responsabilidade do OpenCCP, enquanto o OpenVCP permanece focado em LXC,
  KVM/QEMU e infraestrutura do cluster.
- `BackupController.java` e `ObservabilityController.java` foram removidos do
  OpenVCP principal. Backup e observabilidade possuem appliances próprios,
  com APIs e ciclos de vida independentes.
- `LogController.java` foi removido do OpenVCP principal; agregação e retenção
  de logs pertencem ao appliance OpenVCP Observability.
- `DashboardController.java` foi removido por depender de Incus e por
  apresentar contagens fictícias de tasks e alertas. O frontend deve montar o
  dashboard usando dados reais das rotas Go/Rust.
- `IntegrationController.java` foi removido: a integração PBS e seus secrets
  pertencem ao OpenVCP Backup, não ao Control Plane de virtualização.
- `IpAddressController.java` foi removido; `/api/v1/ips` agora projeta
  endereços reais das interfaces inventariadas pelo Engine Rust.
