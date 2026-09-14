# OpenVCP / Incus — Referência Completa de Configurações de LXC
- analisar as melhores para se incluir em ( Settings )
> Objetivo: catálogo abrangente das configurações que podem ser aplicadas a um container Linux no Incus, organizado para servir como referência de implementação do OpenVCP.
>
> Importante: nem toda chave abaixo é válida em toda versão do Incus, todo driver de storage, todo sistema operacional convidado ou todo ambiente de segurança. O OpenVCP deve descobrir e validar as capacidades reais do host/Incus antes de apresentar uma opção como disponível.

---

## 1. Identidade e metadados

| Chave / recurso | Finalidade | Exemplo |
|---|---|---|
| `name` | Nome da instância | `web-01` |
| `description` | Descrição | `Servidor Web` |
| `project` | Projeto Incus | `default` |
| `type` | Tipo da instância | `container` |
| `architecture` | Arquitetura | `x86_64` |
| `profiles` | Perfis aplicados | `default`, `openvcp-linux` |
| `config` | Configuração da instância | `limits.cpu=4` |
| `devices` | Dispositivos da instância | `root`, `eth0`, `gpu0` |
| `stateful` | Estado persistente em operações suportadas | `true/false` |
| `ephemeral` | Remover instância ao desligar | `true/false` |
| `restore` | Restaurar de snapshot/backup | conforme API |
| `target` | Target de cluster | conforme cluster Incus |
| `location` | Localização/host da instância | conforme cluster |

---

# 2. CPU

| Chave | Finalidade | Exemplo |
|---|---|---|
| `limits.cpu` | Limite/quantidade de CPUs | `4` |
| `limits.cpu.allowance` | Limitação proporcional/temporal de CPU | `50%` |
| `limits.cpu.priority` | Prioridade relativa de CPU | `10` |
| `limits.cpu.nodes` | Restringir a NUMA nodes | `0,1` |
| `limits.cpu.pin_strategy` | Estratégia de pinning quando suportada | conforme versão |
| `limits.cpu` com lista/range | CPUs específicos | `0-3` |
| `limits.cpu` com conjunto | CPUs específicos | `0,2,4-5` |

### Observações

- O significado exato de `limits.cpu` depende do formato utilizado.
- Pinning pode limitar a instância a CPUs específicas.
- `limits.cpu.priority` é relativo às demais instâncias.
- `limits.cpu.allowance` deve ser tratado separadamente de quantidade de vCPUs.
- O OpenVCP não deve assumir que uma opção de CPU existe apenas porque aparece em documentação de outra versão.

---

# 3. Memória

| Chave | Finalidade | Exemplo |
|---|---|---|
| `limits.memory` | Limite de memória | `4GiB` |
| `limits.memory.hugepages` | Configuração relacionada a huge pages | conforme suporte |
| `limits.memory.swap` | Controle de swap | `false` |
| `limits.memory.enforce` | Política de aplicação do limite | `hard` |
| `limits.memory.swap.priority` | Prioridade relacionada a swap | conforme versão |
| `limits.memory` | Unidade aceita pelo Incus | `512MiB`, `4GiB`, etc. |

### Políticas

| Política | Conceito |
|---|---|
| Hard limit | Instância não deve ultrapassar o limite configurado |
| Soft limit | Limite usado como referência quando suportado |
| Swap disabled | Impede/limita uso de swap pela instância |
| Swap enabled | Permite uso de swap conforme configuração do host |

---

# 4. Processos / PID

| Chave | Finalidade | Exemplo |
|---|---|---|
| `limits.processes` | Limite de processos | `4096` |
| `limits.processes.max` | Limite equivalente quando suportado pelo mecanismo | conforme versão |

Uso típico:

```yaml
config:
  limits.processes: "4096"
```

---

# 5. Segurança

## 5.1 Privileged / unprivileged

| Chave | Finalidade | Exemplo |
|---|---|---|
| `security.privileged` | Container privilegiado | `true/false` |
| `security.idmap.isolated` | ID mapping isolado | `true` |
| `security.idmap.base` | Base do ID map | conforme configuração |
| `security.idmap.size` | Tamanho do ID map | conforme configuração |
| `raw.idmap` | Mapeamento de UID/GID específico | conforme formato Incus |

Recomendação para OpenVCP:

```yaml
security.privileged: "false"
security.idmap.isolated: "true"
```

Não habilitar privilégio sem necessidade.

---

# 6. AppArmor

| Chave | Finalidade |
|---|---|
| `security.apparmor.profile` | Perfil AppArmor |
| `raw.apparmor` | Configuração AppArmor avançada |
| `security.nesting` | Permitir nesting |
| `security.syscalls.allow` | Permissões específicas de syscalls |
| `security.syscalls.deny` | Bloqueio de syscalls |
| `security.syscalls.deny_compat` | Controle de compatibilidade |
| `security.syscalls.intercept.mknod` | Interceptar mknod |
| `security.syscalls.intercept.mount` | Interceptar mount |
| `security.syscalls.intercept.mount.allowed` | Mounts permitidos |
| `security.syscalls.intercept.mount.shift` | Shift de mounts |
| `security.syscalls.intercept.setxattr` | Interceptar setxattr |
| `security.syscalls.intercept.bpf` | Interceptar BPF |
| `security.syscalls.intercept.sched_setscheduler` | Interceptar scheduler |
| `security.syscalls.intercept.sysinfo` | Interceptar sysinfo |

---

# 7. Nesting

| Chave | Finalidade |
|---|---|
| `security.nesting` | Permitir containers dentro do container |
| `security.syscalls.intercept.*` | Habilitar operações específicas necessárias para workloads nested |

Exemplo:

```yaml
config:
  security.nesting: "true"
```

Necessário em determinados cenários como Docker/LXD/Incus dentro de LXC.

---

# 8. Secure Boot / firmware / virtualização

Para containers, recursos de firmware/boot de uma VM normalmente não se aplicam.

| Recurso | Container LXC |
|---|---|
| UEFI firmware | Não aplicável como em VM |
| BIOS virtual | Não aplicável |
| Secure Boot | Não aplicável como em VM |
| TPM virtual | Não aplicável como em VM |
| vTPM | Não aplicável |
| CPU virtualization extensions | Não configurado como VM |

---

# 9. Root filesystem

O dispositivo `root` é normalmente um device do tipo `disk`.

Exemplo conceitual:

```yaml
devices:
  root:
    type: disk
    path: /
    pool: local-zfs
    size: 20GiB
```

| Campo | Finalidade |
|---|---|
| `type` | Tipo do device |
| `path` | Caminho dentro do container |
| `pool` | Storage pool |
| `size` | Tamanho |
| `source` | Fonte do volume |
| `readonly` | Somente leitura quando aplicável |
| `shift` | UID/GID shifting quando aplicável |
| `recursive` | Recursividade quando aplicável |

---

# 10. Discos adicionais

Device:

```yaml
devices:
  data:
    type: disk
    source: /srv/data
    path: /data
```

Ou volume gerenciado:

```yaml
devices:
  data:
    type: disk
    pool: local-zfs
    source: web-data
    path: /data
```

Principais opções:

| Campo | Finalidade |
|---|---|
| `source` | Fonte do storage |
| `path` | Mount point |
| `pool` | Storage pool |
| `size` | Tamanho |
| `readonly` | Read-only |
| `recursive` | Montagem recursiva |
| `shift` | Shift de IDs |
| `propagation` | Propagação de mount quando suportada |

---

# 11. Mounts

É possível expor diretórios do host ou volumes gerenciados.

Exemplo:

```yaml
devices:
  shared:
    type: disk
    source: /srv/shared
    path: /mnt/shared
```

Atenção: expor filesystem do host quebra parte do isolamento esperado. O OpenVCP deve exigir permissões elevadas para essa operação.

---

# 12. Bind mounts

| Configuração | Finalidade |
|---|---|
| Host directory → container path | Compartilhar diretório |
| Read-only | Compartilhar sem escrita |
| Recursive | Incluir mounts descendentes |
| Shift | Ajustar ownership |

---

# 13. Networking

## 13.1 NIC

Exemplo:

```yaml
devices:
  eth0:
    type: nic
    network: openvcp-network
    name: eth0
```

Principais campos:

| Campo | Finalidade |
|---|---|
| `type` | `nic` |
| `name` | Nome dentro do container |
| `network` | Rede gerenciada pelo Incus |
| `parent` | Interface bridge/host |
| `nictype` | Tipo de NIC |
| `hwaddr` | MAC address |
| `mtu` | MTU |
| `ipv4.address` | IPv4 fixa |
| `ipv6.address` | IPv6 fixa |
| `ipv4.routes` | Rotas IPv4 |
| `ipv6.routes` | Rotas IPv6 |
| `host_name` | Nome/interface no host |
| `security.mac_filtering` | Filtragem MAC |
| `security.ipv4_filtering` | Filtragem IPv4 |
| `security.ipv6_filtering` | Filtragem IPv6 |
| `security.port_isolation` | Isolamento de portas |
| `boot.priority` | Ordem de inicialização do device |

---

# 14. IP estático

Exemplo:

```yaml
devices:
  eth0:
    type: nic
    network: openvcp-network
    ipv4.address: 10.124.0.50
```

O OpenVCP deve validar:

- endereço livre
- subnet
- gateway
- DHCP reservations
- conflito de IP
- VLAN
- MTU
- IPv4/IPv6

---

# 15. VLAN

Dependendo do backend e configuração de rede:

```yaml
devices:
  eth0:
    type: nic
    parent: ovsbr0
    vlan: 100
```

Possibilidades:

- VLAN access
- VLAN tagged
- VLAN trunk
- bridge
- OVS
- physical NIC
- macvlan
- ipvlan
- routed NIC

As opções exatas dependem do tipo de NIC e do backend.

---

# 16. OVS

Quando o ambiente usa Open vSwitch:

```yaml
devices:
  eth0:
    type: nic
    nictype: bridged
    parent: ovsbr0
```

O OpenVCP pode modelar:

```text
Network
 ├── Bridge
 ├── VLAN
 ├── MTU
 ├── IPv4
 ├── IPv6
 ├── Security
 └── QoS
```

---

# 17. NIC types

Dependendo da versão/backend:

| Tipo | Uso |
|---|---|
| `bridged` | Bridge |
| `macvlan` | MACVLAN |
| `ipvlan` | IPVLAN |
| `routed` | Interface routed |
| `physical` | NIC física |
| `p2p` | Peer-to-peer |
| `ovn` | OVN network |
| `sriov` | SR-IOV, quando suportado |

Nem todos os tipos estão disponíveis em todo ambiente.

---

# 18. Network QoS

Dependendo do device/backend:

| Opção | Finalidade |
|---|---|
| `limits.ingress` | Limitar entrada |
| `limits.egress` | Limitar saída |
| `limits.max` | Limite total |
| `limits.ingress` com burst | Controle de burst quando suportado |
| `limits.egress` com burst | Controle de burst quando suportado |

Exemplo:

```yaml
devices:
  eth0:
    type: nic
    network: openvcp-network
    limits.ingress: 100Mbit
    limits.egress: 100Mbit
```

---

# 19. NIC security

| Opção | Finalidade |
|---|---|
| `security.mac_filtering` | Bloquear MACs não autorizados |
| `security.ipv4_filtering` | Filtragem IPv4 |
| `security.ipv6_filtering` | Filtragem IPv6 |
| `security.port_isolation` | Isolamento de portas |

---

# 20. GPU

Devices podem expor GPUs para containers.

Exemplo conceitual:

```yaml
devices:
  gpu0:
    type: gpu
```

Possibilidades:

| Recurso | Finalidade |
|---|---|
| GPU inteira | Pass-through de GPU |
| GPU device | `/dev/dri/*` ou equivalente |
| NVIDIA | GPU NVIDIA |
| AMD | GPU AMD |
| Intel | GPU Intel |
| MIG | Quando suportado pelo hardware/software |
| SR-IOV GPU | Quando suportado |

---

# 21. USB

Device:

```yaml
devices:
  usb0:
    type: usb
```

Campos normalmente relacionados:

| Campo | Finalidade |
|---|---|
| `vendorid` | Vendor USB |
| `productid` | Product ID |
| `id` | Identificação do dispositivo |
| `uid` | UID |
| `gid` | GID |
| `mode` | Permissão |

---

# 22. Unix character devices

```yaml
devices:
  tun:
    type: unix-char
    path: /dev/net/tun
```

Uso:

- `/dev/net/tun`
- dispositivos específicos
- aceleradores
- hardware especializado

---

# 23. Unix block devices

```yaml
devices:
  block0:
    type: unix-block
    path: /dev/sdb
```

Uso deve ser controlado rigorosamente.

---

# 24. Unix sockets

Device:

```yaml
devices:
  socket:
    type: unix-hotplug
```

Conforme recurso/backend disponível.

---

# 25. PCI devices

Para hardware PCI exposto ao container quando suportado:

```yaml
devices:
  pci0:
    type: pci
```

Uso típico:

- dispositivos especializados
- SR-IOV
- aceleradores
- NICs
- hardware PCI específico

---

# 26. Infiniband

Quando suportado pelo ambiente:

```yaml
devices:
  ib0:
    type: infiniband
```

Pode ser usado em workloads HPC/low latency.

---

# 27. TPM

Alguns dispositivos de segurança/TPM podem ser expostos dependendo do tipo de instância e versão.

Para LXC, não tratar TPM virtual como recurso equivalente ao de VM.

---

# 28. Proxy device

Permite encaminhar conexão entre host e container.

Exemplo conceitual:

```yaml
devices:
  web:
    type: proxy
    listen: tcp:0.0.0.0:8080
    connect: tcp:127.0.0.1:80
```

Pode implementar:

- TCP
- UDP
- UNIX socket
- port forwarding
- reverse proxy simples

---

# 29. Proxy — modos

| Direção | Exemplo |
|---|---|
| Host → Container | `listen host → connect container` |
| Container → Host | `listen container → connect host` |
| TCP | TCP forwarding |
| UDP | UDP forwarding |
| UNIX | UNIX socket forwarding |

---

# 30. Console / terminal

Operações suportadas pelo Incus:

| Operação | Função |
|---|---|
| Console | Console da instância |
| Exec | Executar comando |
| Shell | Abrir shell |
| File push | Enviar arquivo |
| File pull | Baixar arquivo |
| File delete | Remover arquivo |
| File edit | Editar arquivo |

O OpenVCP pode expor isso como Operations/Workloads, sem inventar dados.

---

# 31. Autostart

Configurações relacionadas à inicialização:

| Chave | Finalidade |
|---|---|
| `boot.autostart` | Iniciar automaticamente |
| `boot.autostart.delay` | Atraso antes de iniciar |
| `boot.autostart.priority` | Prioridade de boot |
| `boot.stop.priority` | Ordem de shutdown |
| `boot.host_shutdown_timeout` | Timeout em shutdown do host |

Exemplo:

```yaml
config:
  boot.autostart: "true"
  boot.autostart.priority: "10"
```

---

# 32. Cloud-init

Dependendo da imagem:

```yaml
user.user-data: |
  #cloud-config
  packages:
    - nginx
```

Possíveis configurações:

- hostname
- usuários
- SSH keys
- packages
- scripts
- network
- timezone
- mounts
- cloud-init modules

---

# 33. Environment / metadata

O Incus possui mecanismos de configuração e metadata.

Exemplos de conceitos:

| Recurso | Uso |
|---|---|
| Config keys | Configuração |
| Description | Descrição |
| Metadata | Metadados |
| User properties | Dados customizados |
| Image properties | Propriedades herdadas da imagem |

Para OpenVCP:

```text
OpenVCP metadata
 ├── tenant
 ├── project
 ├── environment
 ├── owner
 ├── cost-center
 ├── application
 └── tags
```

Esses dados devem ficar no modelo OpenVCP, não em campos arbitrários do Incus sem necessidade.

---

# 34. Tags

Tags podem ser utilizadas para organização, busca e automação.

Exemplos:

```text
production
database
web
critical
kubernetes
backup
```

O OpenVCP deve distinguir:

```text
OpenVCP Tags
Incus metadata/properties
```

e não assumir equivalência automática.

---

# 35. Raw LXC configuration

O Incus permite configurações avançadas usando opções `raw.*` em cenários específicos.

Exemplos conceituais:

```yaml
raw.lxc: |
  lxc.apparmor.profile=...
  lxc.mount.auto=...
```

Outros namespaces `raw.*` podem existir conforme o subsistema:

```text
raw.lxc
raw.idmap
raw.apparmor
raw.seccomp
```

**Regra OpenVCP:** raw configuration deve ser uma área avançada, protegida por RBAC e validada antes da aplicação.

---

# 36. LXC hooks

Quando permitido pelo ambiente/configuração, hooks podem executar ações em determinados momentos do lifecycle.

Conceitos:

```text
pre-start
start
post-stop
mount
```

Não assumir que qualquer hook do LXC é seguro ou suportado em todas as versões.

---

# 37. Sysctl

É possível configurar parâmetros do kernel dentro do container apenas quando o kernel/namespace e as políticas de segurança permitem.

Exemplo:

```text
net.ipv4.ip_forward
net.ipv6.conf.all.forwarding
```

O OpenVCP não deve oferecer um "sysctl global" sem separar:

```text
Container namespace
Host kernel
```

---

# 38. Timezone / clock

Containers compartilham o kernel do host.

Portanto:

```text
Kernel clock → Host
Timezone → Guest userspace
```

Não existe um kernel independente dentro do LXC.

---

# 39. Hostname

Pode ser definido no container:

```yaml
config:
  volatile.hostname: web-01
```

Dependendo da versão/uso, a propriedade pode ser gerenciada pela API de instância/metadata e não deve ser manipulada diretamente como configuração permanente sem consultar a versão do Incus.

---

# 40. Architecture

Arquitetura da instância:

```text
x86_64
aarch64
armhf
...
```

A disponibilidade depende das imagens e do host.

---

# 41. Image

Um container pode ser criado a partir de:

| Fonte | Exemplo |
|---|---|
| Image server | `images:` |
| Image alias | `images:rockylinux/10` |
| Local image | arquivo/metadata |
| Fingerprint | SHA-256 |
| Copy | outra instância |
| Snapshot | snapshot |
| Backup | backup compatível |

---

# 42. Profiles

Profiles são um dos principais mecanismos de padronização.

Exemplo:

```text
default
openvcp-base
openvcp-network
openvcp-monitoring
openvcp-k8s
```

Uma instância pode receber múltiplos profiles.

Modelo:

```text
Profile
 ├── config
 └── devices
```

Depois:

```text
Instance
 ├── Profiles
 ├── Instance config
 └── Instance devices
```

A configuração efetiva resulta da combinação dos profiles e da configuração específica da instância.

---

# 43. Snapshots

Configurações/operações:

| Recurso | Função |
|---|---|
| Snapshot | Ponto de restauração |
| Snapshot expiry | Expiração automática |
| Snapshot stateful | Estado de memória quando suportado |
| Rename | Renomear snapshot |
| Restore | Restaurar |
| Delete | Excluir |

Exemplo:

```bash
incus snapshot create web-01 before-upgrade
```

---

# 44. Backup

Incus possui mecanismos de backup/export/import conforme a versão.

Conceitos:

```text
Instance
 ├── Export
 ├── Import
 ├── Backup
 └── Restore
```

No OpenVCP:

```text
Protection
 ├── Backups
 ├── Repositories
 ├── Policies
 └── Recovery Points
```

PBS deve ser tratado como integração externa, não como substituto da API interna do Incus.

---

# 45. Migration

Operações possíveis dependem do cluster e storage:

```text
Instance migration
Live migration
Cold migration
Storage migration
Cross-host move
```

No OpenVCP:

```text
Operations
 ├── Tasks
 └── Migrations
```

Toda migração deve gerar Task real.

---

# 46. Cluster placement

Em Incus cluster:

| Conceito | Uso |
|---|---|
| Location | Host/cluster member |
| Target | Destino |
| Cluster member | Nó |
| Failure domain | Domínio de falha |
| Storage location | Local/distribuído |

O OpenVCP pode adicionar sua própria camada:

```text
Datacenter
 └── Zone
     └── Cluster
         └── Host
             └── Instance
```

---

# 47. Storage drivers

Possíveis drivers dependem da versão e do ambiente.

Comumente encontrados:

```text
dir
btrfs
lvm
lvmcluster
zfs
ceph
cephfs
cephobject
```

Nem todos são adequados para containers em todo cenário.

---

# 48. Storage pool

Uma instância pode utilizar storage pool para o root disk:

```yaml
devices:
  root:
    type: disk
    path: /
    pool: openvcp-ceph
```

---

# 49. Storage volume

Volumes customizados podem ser anexados:

```yaml
devices:
  database:
    type: disk
    pool: openvcp-ceph
    source: db-data
    path: /var/lib/database
```

---

# 50. ZFS

Quando o backend é ZFS:

```text
openvcp-zfs
 ├── Pool
 ├── Dataset
 ├── Volume
 ├── Snapshot
 └── Clone
```

O Incus deve ser acessado pela API/CLI, nunca pela DB interna.

---

# 51. Ceph

Quando utilizando Ceph:

```text
openvcp-ceph
 ├── MON
 ├── MGR
 ├── OSD
 ├── Pool
 ├── RBD
 └── CephFS
```

O OpenVCP deve atuar como orquestrador.

---

# 52. Resource limits

Resumo:

```yaml
config:
  limits.cpu: "4"
  limits.memory: "4GiB"
  limits.processes: "4096"
```

Esses são os principais limites de workload.

---

# 53. Security profiles

O modelo de segurança pode incluir:

```text
AppArmor
Seccomp
ID mapping
Nesting
Privilege
Device ACL
Network filtering
Filesystem isolation
```

---

# 54. Seccomp

Configuração avançada pode envolver:

```text
security.syscalls.allow
security.syscalls.deny
security.syscalls.deny_compat
security.syscalls.intercept.*
raw.seccomp
```

O OpenVCP deve validar regras antes de aplicá-las.

---

# 55. Device passthrough

Resumo de devices que podem aparecer conforme versão/backend:

```text
disk
nic
gpu
usb
unix-char
unix-block
unix-hotplug
proxy
pci
infiniband
```

A disponibilidade deve ser descoberta dinamicamente.

---

# 56. Lifecycle

Lifecycle típico:

```text
CREATED
  ↓
STOPPED
  ↓
STARTING
  ↓
RUNNING
  ↓
STOPPING
  ↓
STOPPED
```

Outras situações:

```text
FROZEN
ERROR
UNKNOWN
```

Não inventar estados no OpenVCP.

---

# 57. Container actions

Operações comuns:

```bash
incus start NAME
incus stop NAME
incus restart NAME
incus freeze NAME
incus unfreeze NAME
incus pause NAME
incus delete NAME
incus rename NAME NEW_NAME
```

Operações administrativas:

```bash
incus config show NAME
incus config edit NAME
incus config set NAME KEY VALUE
incus config unset NAME KEY
incus config device add ...
incus config device remove ...
```

---

# 58. Execução de comandos

```bash
incus exec NAME -- COMMAND
```

Exemplos:

```bash
incus exec web-01 -- systemctl status nginx
incus exec web-01 -- ip addr
incus exec web-01 -- df -h
```

OpenVCP deve registrar:

```text
Task
 ├── command
 ├── instance
 ├── user
 ├── started_at
 ├── completed_at
 ├── exit_code
 └── result
```

Nunca registrar secrets ou credenciais em logs.

---

# 59. File API

Operações:

```text
push
pull
delete
list
```

Exemplos:

```bash
incus file push local.conf web-01/etc/example.conf
incus file pull web-01/etc/example.conf .
```

---

# 60. Console

Possíveis modos:

```text
console
console --type=vga
console --type=console
```

O modo disponível depende da instância e versão.

---

# 61. Metrics

O Incus pode disponibilizar informações/metrics dependendo da configuração:

```text
CPU
Memory
Network
Disk
Processes
State
```

OpenVCP deve obter dados reais.

Não criar:

```text
CPU = 45%
RAM = 62%
```

sem uma fonte real.

---

# 62. Logs

Fontes possíveis:

```text
Incus daemon
Instance logs
Application logs
Kernel logs
Systemd journal
```

OpenVCP deve separar:

```text
Observability
 ├── Logs
 ├── Events
 ├── Metrics
 └── Alerts
```

---

# 63. Events

Eventos do Incus podem representar:

```text
instance created
instance started
instance stopped
instance deleted
instance updated
snapshot created
network changed
storage changed
```

O OpenVCP pode consumir eventos reais e transformá-los em eventos do seu domínio.

---

# 64. Configuração avançada de kernel/cgroup

O Incus utiliza mecanismos do kernel Linux, especialmente:

```text
cgroups
namespaces
AppArmor
seccomp
netfilter
veth
bridge
OVS
```

O OpenVCP deve descobrir:

```text
cgroup v1/v2
kernel features
idmap support
AppArmor
seccomp
network capabilities
storage capabilities
```

---

# 65. Cgroups

Áreas relevantes:

```text
CPU
Memory
PIDs
IO
Devices
CPUSET
```

A exposição efetiva depende do backend/kernel e das opções Incus disponíveis.

---

# 66. I/O limits

Dependendo do storage/backend e versão:

```text
limits.read
limits.write
limits.read
limits.write
```

Pode haver limitação de:

```text
IOPS
bandwidth
read
write
```

Não apresentar como disponível sem verificar a capacidade real do storage driver/device.

---

# 67. Disk I/O

No nível do device de disco, configurações podem controlar:

```text
read bandwidth
write bandwidth
read IOPS
write IOPS
```

O suporte depende do backend.

---

# 68. NUMA

Recursos relacionados a CPU/NUMA podem existir:

```text
CPU affinity
NUMA nodes
CPU pinning
```

Não assumir NUMA em hosts sem NUMA.

---

# 69. Huge Pages

Containers podem consumir hugepages disponíveis no host em cenários suportados.

Categorias:

```text
2 MiB
1 GiB
```

A configuração deve ser validada no host antes de ser disponibilizada.

---

# 70. Host devices

Dispositivos podem ser expostos de forma controlada:

```text
GPU
USB
PCI
block
char
network
```

O OpenVCP deve aplicar RBAC forte.

---

# 71. Resource pools / quotas no OpenVCP

Não são necessariamente chaves nativas do Incus.

No OpenVCP:

```text
VDC
 └── Resource Pool
     ├── CPU quota
     ├── Memory quota
     ├── Storage quota
     ├── IP quota
     └── Container quota
```

O OpenVCP traduz quotas para limites reais quando suportados.

---

# 72. Tenant / Project

Incus possui Projects.

OpenVCP pode ter:

```text
Organization
 ├── Project
 │    ├── VDC
 │    ├── Resource Pool
 │    └── Workloads
```

Não criar um segundo sistema de tenant dentro do Incus sem necessidade.

---

# 73. OpenVCP → Incus mapping

Modelo recomendado:

```text
OpenVCP Container
        │
        ├── Datacenter
        ├── Zone
        ├── Cluster
        ├── Host
        ├── Project
        ├── VDC
        ├── Resource Pool
        └── Policy
                 │
                 ↓
             Incus Instance
                 │
                 ├── config
                 ├── devices
                 ├── profiles
                 ├── storage
                 ├── network
                 └── state
```

---

# 74. Configuração completa de exemplo

Exemplo conceitual:

```yaml
name: web-01
type: container
architecture: x86_64

profiles:
  - default
  - openvcp-base

config:
  limits.cpu: "4"
  limits.cpu.priority: "10"
  limits.memory: "4GiB"
  limits.memory.swap: "false"
  limits.processes: "4096"

  security.privileged: "false"
  security.idmap.isolated: "true"
  security.nesting: "false"

  boot.autostart: "true"
  boot.autostart.priority: "10"

devices:
  root:
    type: disk
    path: /
    pool: openvcp-zfs
    size: 20GiB

  eth0:
    type: nic
    network: openvcp-network
    name: eth0
    ipv4.address: 10.124.0.50
    mtu: "1500"

  data:
    type: disk
    pool: openvcp-ceph
    source: web-01-data
    path: /data
```

---

# 75. Modelo ideal para o OpenVCP UI

O formulário de criação/edição de container pode ser dividido em:

```text
Workloads
└── Containers
    └── Create / Edit
        ├── General
        │   ├── Name
        │   ├── Description
        │   ├── Image
        │   ├── Architecture
        │   ├── Project
        │   └── Profiles
        │
        ├── Compute
        │   ├── CPU
        │   ├── CPU Limit
        │   ├── CPU Priority
        │   ├── CPU Pinning
        │   └── NUMA
        │
        ├── Memory
        │   ├── RAM
        │   ├── Swap
        │   └── Huge Pages
        │
        ├── Storage
        │   ├── Root Disk
        │   ├── Additional Disks
        │   ├── Storage Pool
        │   ├── Size
        │   ├── Read-only
        │   └── I/O Limits
        │
        ├── Network
        │   ├── NICs
        │   ├── Network
        │   ├── IPv4
        │   ├── IPv6
        │   ├── MAC
        │   ├── VLAN
        │   ├── MTU
        │   ├── Routes
        │   ├── QoS
        │   └── Security
        │
        ├── Security
        │   ├── Privileged
        │   ├── ID Mapping
        │   ├── Nesting
        │   ├── AppArmor
        │   ├── Seccomp
        │   └── Syscalls
        │
        ├── Devices
        │   ├── GPU
        │   ├── USB
        │   ├── PCI
        │   ├── Block
        │   ├── Character
        │   ├── Proxy
        │   └── Infiniband
        │
        ├── Startup
        │   ├── Autostart
        │   ├── Start Delay
        │   ├── Start Priority
        │   └── Stop Priority
        │
        ├── Cloud-init
        │   ├── User
        │   ├── SSH
        │   ├── Packages
        │   ├── Network
        │   └── Scripts
        │
        ├── Advanced
        │   ├── Raw LXC
        │   ├── Raw ID Map
        │   ├── Raw AppArmor
        │   ├── Raw Seccomp
        │   └── Metadata
        │
        └── Operations
            ├── Start
            ├── Stop
            ├── Restart
            ├── Freeze
            ├── Snapshot
            ├── Backup
            ├── Migrate
            └── Delete
```

---

# 76. Regras para implementação no OpenVCP

## Regra 1 — Descoberta real

Antes de exibir uma opção:

```text
OpenVCP Manager
      ↓
OpenVCP Agent
      ↓
Incus API
      ↓
Host capabilities
```

Validar:

```text
storage drivers
network types
GPU
PCI
USB
NUMA
hugepages
cgroup
security features
```

---

## Regra 2 — Sem mocks

Nunca retornar:

```text
CPU: 8
RAM: 64GB
GPU: NVIDIA
```

se isso não vier de uma fonte real.

---

## Regra 3 — Não acessar banco interno do Incus

Fluxo obrigatório:

```text
OpenVCP Manager
       ↓
OpenVCP Agent / Incus API
       ↓
Incus
```

Nunca:

```text
OpenVCP Manager
       ↓
Incus internal database
```

---

## Regra 4 — Configuração efetiva

O OpenVCP deve distinguir:

```text
Profile configuration
+
Instance configuration
+
Device configuration
+
Runtime state
```

---

## Regra 5 — Configuração inválida

Se uma configuração não puder ser aplicada:

```text
HTTP 400
```

ou:

```text
NOT_IMPLEMENTED
```

ou:

```text
UNAVAILABLE
```

conforme a causa.

Nunca marcar como `READY` uma configuração que falhou.

---

# 77. CLI útil para auditoria

```bash
incus config show <container>
incus config show <container> --expanded
incus config device list <container>
incus config device show <container>
incus info <container>
incus list
incus profile show <profile>
incus profile list
incus storage list
incus storage show <pool>
incus network list
incus network show <network>
incus admin show-local
incus info --resources
```

Para o OpenVCP, a referência mais importante para descoberta de recursos do host é:

```bash
incus info --resources
```

---

# 78. Checklist de implementação

| Área | Implementar |
|---|---:|
| Identity | Sim |
| Description | Sim |
| Profiles | Sim |
| Image | Sim |
| CPU | Sim |
| CPU priority | Sim |
| CPU pinning | Conforme capacidade |
| Memory | Sim |
| Swap | Conforme suporte |
| Process limit | Sim |
| Root disk | Sim |
| Additional disks | Sim |
| Storage pools | Sim |
| Storage volumes | Sim |
| Network | Sim |
| Static IP | Sim |
| IPv6 | Sim |
| VLAN | Conforme backend |
| MTU | Sim |
| Routes | Conforme backend |
| Network QoS | Conforme suporte |
| MAC filtering | Conforme suporte |
| IP filtering | Conforme suporte |
| AppArmor | Conforme host |
| Seccomp | Conforme host |
| ID mapping | Sim |
| Privileged | Sim, controlado por RBAC |
| Nesting | Sim, controlado por RBAC |
| GPU | Conforme host |
| USB | Conforme host |
| PCI | Conforme host |
| Infiniband | Conforme host |
| Proxy | Conforme backend |
| Cloud-init | Conforme image |
| Autostart | Sim |
| Snapshots | Sim |
| Backup | Sim |
| Migration | Conforme cluster/storage |
| Console | Sim |
| Exec | Sim |
| File API | Sim |
| Raw LXC | Avançado/RBAC |
| Raw AppArmor | Avançado/RBAC |
| Raw Seccomp | Avançado/RBAC |
| Metadata | Sim |
| Events | Sim |
| Metrics | Sim |
| Logs | Sim |
| Reconciliation | Sim |

---

# 79. Arquitetura recomendada no OpenVCP

```text
                         OpenVCP UI
                             │
                             ▼
                       OpenVCP API
                             │
                             ▼
                      OpenVCP Manager
                             │
              ┌──────────────┼──────────────┐
              │              │              │
              ▼              ▼              ▼
       Resource Service  Network Service  Storage Service
              │              │              │
              └──────────────┼──────────────┘
                             ▼
                       OpenVCP Agent
                             │
                             ▼
                        Incus API
                             │
              ┌──────────────┼──────────────┐
              ▼              ▼              ▼
           Compute        Network         Storage
              │              │              │
              ▼              ▼              ▼
           cgroups          OVS       ZFS / Ceph / NFS
              │
              ▼
         Linux Kernel
              │
              ▼
         LXC Container
```

---

# 80. Conclusão

Um LXC no Incus não é apenas:

```text
CPU
RAM
Disk
Network
```

Para o OpenVCP, o modelo completo deve considerar:

```text
Identity
Profiles
Image
Compute
Memory
PID limits
Storage
Volumes
Network
VLAN
Routes
QoS
Security
ID mapping
AppArmor
Seccomp
Nesting
Devices
GPU
USB
PCI
Infiniband
Proxy
Cloud-init
Startup
Snapshots
Backup
Migration
Console
Exec
File API
Events
Metrics
Logs
Metadata
Advanced/raw configuration
```

A implementação correta no OpenVCP é tratar isso como um **Container Configuration Model** baseado nas capacidades reais do Incus/host, e não como uma lista fixa de campos hardcoded.

