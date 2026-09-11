# MANTENDO COMPLETAMENTE O BRADING VISUAL DO FRONTEND
- PROIBIDO REMOVER AS CORES, OU ALTERAR O ESTILOS DOS BOTÕES!
----------------------------------------------------------
- APENAS UM REPOSICIONAMENTO NA ORGANIZAÇÃO DAS OPÇÕES NO SIDEBAR:
OPENVCP
│
├── Overview
│
├── Infrastructure
│   ├── Datacenters
│   ├── Zones
│   ├── Clusters
│   ├── Hosts
│   ├── Storage
│   └── Networks
│
├── Workloads
│   ├── Containers
│   ├── Virtual Machines
│   ├── Images
│   ├── Templates
│   └── Snapshots
│
├── Resources
│   ├── Compute
│   ├── Memory
│   ├── IP Addresses
│   ├── Quotas
│   └── Resource Pools
│
├── Operations
│   ├── Tasks
│   ├── Jobs
│   ├── Migrations
│   └── Recovery
│
├── Protection
│   ├── Backups
│   ├── Repositories
│   ├── Policies
│   ├── Recovery Points
│   └── Disaster Recovery
│
├── Observability
│   ├── Overview
│   ├── Metrics
│   ├── Logs
│   ├── Events
│   ├── Alerts
│   ├── Health
│   └── Capacity
│
└── Administration
    ├── Organizations
    ├── Projects
    ├── Users
    ├── Roles
    ├── Policies
    ├── API Keys
    ├── Audit
    ├── Integrations
    ├── Settings
    └── About
-------------------------------------
- essa seria a devida reorganização das opções do frontend!
- NÃO DEVE PERDER FUNCIONALIDADES!
- NÃO DEVE MUDAR O BRANDING
- NÃO DEVE PERDER CAPACIDADES!
- AJUSTE VISUAL APENAS PARA GANHAR CAPACIDADE DE ORGANIZAÇÃO E CRESCIMENTO!
-------------------------------------
# Infrastructure
- Aqui ficam os componentes reais da infraestrutura.
Infrastructure
├── Datacenters
├── Zones
├── Clusters
├── Hosts
├── Storage
└── Networks

- Hierarquia:
Datacenter
   │
   └── Zone
        │
        └── Cluster
             │
             ├── Host
             ├── Host
             └── Host
- Storage e Network ficam aqui porque representam infraestrutura.
-------------------------------------
# Workloads
- Tudo que efetivamente roda na plataforma.
Aqui eu manteria Virtual Machines, mesmo usando Incus atualmente.
Isso deixa o OpenVCP preparado para uma evolução futura sem transformar o menu novamente. 
Workloads
├── Containers
├── Virtual Machines
├── Images
├── Templates
└── Snapshots
-------------------------------------
# Resources
Resources
├── Compute
├── Memory
├── IP Addresses
├── Quotas
└── Resource Pools
Aqui não ficam os recursos físicos novamente.

Aqui ficam alocação, limites e abstrações de consumo.
- Exemplo:
Host
│
├── 64 CPU
├── 256 GB RAM
└── 10 TB Storage
        │
        ▼
Resource Pool
        │
        ▼
VDC / Project
        │
        ├── 20 vCPU
        ├── 64 GB RAM
        └── 2 TB Storage
- Por isso Storage não precisa aparecer novamente em Resources.
-------------------------------------
# Operations
Operations
├── Tasks
├── Jobs
├── Migrations
└── Recovery
- Tudo relacionado a ações e lifecycle operacional.
- E dentro de Tasks:

Tasks
├── Recent Tasks
├── Statistics
├── Logs
└── Audit
-------------------------------------
# Protection
- Essa seção merece existir separadamente.
Protection
├── Backups
├── Repositories
├── Policies
├── Recovery Points
└── Disaster Recovery
Porque backup não é simplesmente uma operação.
Você terá futuramente conceitos como:
Backup Policy
     │
     ▼
Workload
     │
     ▼
Repository
     │
     ▼
Recovery Point
E isso deixa espaço para evoluir para uma solução de backup própria do OpenVCP.
-------------------------------------
# Observability
Sua estrutura atual aqui já está muito boa:
Observability
├── Overview
├── Metrics
├── Logs
├── Events
├── Alerts
├── Health
└── Capacity
-------------------------------------
# Administration
Administration
├── Organizations
├── Projects
├── Users
├── Roles
├── Policies
├── API Keys
├── Audit
├── Integrations
├── Settings
└── About
Isso também prepara o OpenVCP para multi-tenancy:
Organization
     │
     └── Project
          │
          ├── Users
          ├── Quotas
          └── Workloads
-------------------------------------
# Uma mudança que eu faria no seu modelo atual

Você atualmente tem:

Resources
└── Virtual Data Centers
# Eu tiraria VDC de Resources.

Colocaria:

Resources
├── Compute
├── Memory
├── IP Addresses
├── Quotas
└── Resource Pools
e trataria VDC como uma entidade de organização/consumo, não simplesmente como um recurso.
----------------------------------------------
----------------------------------------------
# Portanto, versão que eu considero FINAL
OPENVCP
│
├── Overview
│
├── Infrastructure
│   ├── Datacenters
│   ├── Zones
│   ├── Clusters
│   ├── Hosts
│   ├── Storage
│   └── Networks
│
├── Workloads
│   ├── Containers
│   ├── Virtual Machines
│   ├── Images
│   ├── Templates
│   └── Snapshots
│
├── Resources
│   ├── Virtual Data Centers
│   ├── Resource Pools
│   ├── Quotas
│   ├── Compute
│   ├── Memory
│   └── IP Addresses
│
├── Operations
│   ├── Tasks
│   ├── Jobs
│   ├── Migrations
│   └── Recovery
│
├── Protection
│   ├── Backups
│   ├── Repositories
│   ├── Policies
│   ├── Recovery Points
│   └── Disaster Recovery
│
├── Observability
│   ├── Overview
│   ├── Metrics
│   ├── Logs
│   ├── Events
│   ├── Alerts
│   ├── Health
│   └── Capacity
│
└── Administration
    ├── Organizations
    ├── Projects
    ├── Users
    ├── Roles
    ├── Policies
    ├── API Keys
    ├── Audit
    ├── Integrations
    ├── Settings
    └── About

