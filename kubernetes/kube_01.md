# OpenVCP Manager — Implementação da camada Kubernetes/K3s

## CONTEXTO DO PROJETO

Você está trabalhando no projeto **OpenVCP — Open Virtual Container Platform**.

O OpenVCP é uma plataforma de infraestrutura baseada em:

* Rocky Linux
* Incus como engine de containers
* OpenVCP Agent no host
* OpenVCP Manager em Spring Boot/Java
* PostgreSQL
* React + TypeScript no frontend
* Open vSwitch para networking
* ZFS, NFS e Ceph para storage
* OpenVCP CLI (`ovc`)
* OpenVCP UI

O objetivo deste trabalho é adicionar ao **openvcp-manager** uma camada completa de gerenciamento de Kubernetes utilizando inicialmente **K3s**.

---

# 1. OBJETIVO

Implementar dentro do `openvcp-manager` um módulo de orquestração do ciclo de vida de clusters Kubernetes baseados em K3s.

O Kubernetes deve ser uma capacidade nativa do OpenVCP, porém **não deve criar uma nova árvore de navegação independente chamada `Kubernetes`**.

A UI do OpenVCP já possui uma arquitetura definida e deve ser preservada.

A estrutura atual é:

```text
OpenVCP
│
├── Overview
│
├── Infrastructure
│   ├── Datacenters
│   ├── Zones
│   ├── Clusters
│   ├── Hosts
│   ├── Storage
│   ├── Networks
│   └── Services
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
```

Essa estrutura é **fonte de verdade para a integração da camada Kubernetes**.

Não alterar essa hierarquia sem necessidade arquitetural explícita.

---

# 2. PRINCÍPIO FUNDAMENTAL DA UI

NÃO criar:

```text
Kubernetes
├── Clusters
├── Nodes
├── Namespaces
└── Workloads
```

como uma nova seção de primeiro nível.

Em vez disso, Kubernetes deve ser apresentado através dos conceitos existentes do OpenVCP.

A integração deverá seguir esta lógica:

```text
Infrastructure
│
├── Clusters
├── Hosts
├── Storage
├── Networks
└── Services
```

e:

```text
Workloads
│
├── Containers
├── Virtual Machines
├── Images
├── Templates
└── Snapshots
```

O Kubernetes será uma **camada de plataforma sobre Infrastructure + Workloads**, e não uma infraestrutura paralela.

---

# 3. MODELO CONCEITUAL

A arquitetura deve ser:

```text
                         OPENVCP
                            │
          ┌─────────────────┼─────────────────┐
          │                 │                 │
          ▼                 ▼                 ▼
   Infrastructure       Workloads         Resources
          │                 │                 │
          │                 │                 │
          └────────────┬────┴─────────────────┘
                       │
                       ▼
                 Kubernetes Layer
                       │
                       ▼
                      K3s
```

O Kubernetes consome recursos já existentes do OpenVCP.

Exemplo:

```text
OpenVCP Cluster
      │
      ├── Host01
      ├── Host02
      └── Host03
             │
             ▼
      Kubernetes Cluster
             │
       ┌─────┴─────┐
       │           │
    Control       Worker
     Plane         Nodes
```

---

# 4. MAPEAMENTO KUBERNETES → UI EXISTENTE

Os conceitos Kubernetes devem ser associados às áreas existentes.

## 4.1 Kubernetes Cluster

Um Kubernetes Cluster é um **cluster de plataforma/workload**, associado à infraestrutura existente.

A UI deve utilizar:

```text
Infrastructure
└── Clusters
```

para representar a infraestrutura física/lógica.

Porém o detalhe de um cluster poderá possuir informações de Kubernetes quando aplicável.

Exemplo:

```text
Infrastructure
└── Clusters
    └── Compute-Cluster-01
        │
        ├── Hosts
        ├── Storage
        ├── Networks
        │
        └── Kubernetes
            ├── K3s Cluster
            ├── Node Pools
            └── Nodes
```

Não duplicar o conceito de infraestrutura `Cluster` se ele já existir no domínio.

---

# 5. KUBERNETES CLUSTER COMO RECURSO DO OPENVCP

Criar o domínio:

```text
KubernetesCluster
```

mas relacioná-lo à infraestrutura existente.

Exemplo:

```text
KubernetesCluster
│
├── Project
├── Tenant / Organization
├── Datacenter
├── Zone
├── Infrastructure Cluster
├── Network
├── Storage
└── Nodes
```

A nomenclatura interna deve diferenciar:

```text
Infrastructure Cluster
```

de:

```text
Kubernetes Cluster
```

quando necessário para evitar ambiguidade.

---

# 6. WORKLOADS

Os nodes Kubernetes serão workloads gerenciados pelo OpenVCP.

A relação deve ser:

```text
Workloads
│
└── Containers
    │
    ├── k8s-prod-cp-01
    ├── k8s-prod-cp-02
    ├── k8s-prod-cp-03
    ├── k8s-prod-worker-01
    ├── k8s-prod-worker-02
    └── k8s-prod-worker-03
```

Cada node K3s será inicialmente um **container Incus real**.

Portanto:

```text
Kubernetes Node
       │
       ▼
Incus Container
       │
       ▼
K3s
```

Não criar uma abstração que esconda completamente o workload Incus.

O OpenVCP deve conseguir correlacionar:

```text
Kubernetes Node
        ↕
Incus Container
```

---

# 7. NODE POOLS

Node Pools não precisam obrigatoriamente ser uma entrada global na navegação.

Devem aparecer no contexto do:

```text
Kubernetes Cluster
```

Exemplo:

```text
Infrastructure
└── Clusters
    └── Compute-Cluster-01
        │
        └── Kubernetes
            │
            └── Production
                ├── Overview
                ├── Node Pools
                │   ├── Control Plane
                │   ├── General
                │   └── Compute
                │
                └── Nodes
```

---

# 8. KUBERNETES WORKLOADS

Não confundir:

```text
OpenVCP Workloads
```

com:

```text
Kubernetes Workloads
```

São níveis diferentes.

OpenVCP:

```text
Workloads
├── Containers
└── Virtual Machines
```

Kubernetes:

```text
Kubernetes Cluster
└── Workloads
    ├── Pods
    ├── Deployments
    ├── StatefulSets
    ├── DaemonSets
    ├── Jobs
    └── CronJobs
```

Kubernetes Workloads devem ser visualizados **dentro do contexto do Kubernetes Cluster**, não adicionados como uma nova categoria global no menu.

---

# 9. NAMESPACES

Namespaces também devem existir dentro do contexto do Kubernetes Cluster.

Exemplo:

```text
Kubernetes Cluster
│
├── Overview
├── Nodes
├── Node Pools
├── Namespaces
├── Workloads
├── Services
├── Ingress
└── Storage
```

Isso pode ser uma página interna/detalhe, não uma entrada global.

---

# 10. SERVICES

O conceito de Kubernetes Service deve ser diferenciado de:

```text
Infrastructure → Services
```

porque são conceitos diferentes.

No backend utilizar nomenclatura explícita quando necessário:

```text
KubernetesService
```

ou equivalente.

Na UI:

```text
Kubernetes Cluster
└── Services
```

Enquanto:

```text
Infrastructure
└── Services
```

continua representando serviços de infraestrutura do OpenVCP.

Não misturar os dois domínios.

---

# 11. INGRESS

Ingress deve existir somente dentro do contexto Kubernetes.

Exemplo:

```text
Kubernetes Cluster
└── Ingress
```

Não adicionar:

```text
Infrastructure → Ingress
```

sem necessidade.

---

# 12. STORAGE

Kubernetes Storage deve consumir a infraestrutura de storage existente.

A arquitetura deve ser:

```text
Infrastructure
└── Storage
    │
    ├── local-zfs
    ├── NFS
    └── openvcp-ceph
             │
             ▼
        Kubernetes
             │
             ├── StorageClass
             ├── PersistentVolume
             └── PersistentVolumeClaim
```

O recurso físico permanece em:

```text
Infrastructure → Storage
```

Enquanto os recursos Kubernetes aparecem no contexto do cluster:

```text
Kubernetes Cluster
└── Storage
    ├── StorageClasses
    ├── PersistentVolumes
    └── PersistentVolumeClaims
```

---

# 13. NETWORKING

A mesma regra deve ser aplicada a networking.

Infraestrutura:

```text
Infrastructure
└── Networks
```

Kubernetes:

```text
Kubernetes Cluster
└── Networking
    ├── Cluster Network
    ├── Pod CIDR
    ├── Service CIDR
    ├── Services
    └── Ingress
```

A rede física/virtual é administrada pelo OpenVCP.

A rede interna do Kubernetes é administrada pelo K3s/Kubernetes.

---

# 14. RESOURCE MANAGEMENT

Kubernetes deve consumir os recursos do OpenVCP:

```text
Resources
├── Virtual Data Centers
├── Resource Pools
├── Quotas
├── Compute
├── Memory
└── IP Addresses
```

Exemplo:

```text
Resource Pool
     │
     ▼
Kubernetes Cluster
     │
     ├── Control Plane
     └── Worker Nodes
```

Quotas devem ser aplicáveis antes do provisioning.

Exemplo:

```text
Tenant
└── Project
    └── Resource Pool
        └── Kubernetes Cluster
```

Não criar um sistema separado de quotas Kubernetes.

---

# 15. OPERATIONS

As operações Kubernetes devem utilizar:

```text
Operations
├── Tasks
├── Jobs
├── Migrations
└── Recovery
```

Não criar:

```text
Kubernetes → Operations
```

como outro sistema paralelo.

Exemplo:

```text
Operations
└── Tasks

Create Kubernetes Cluster
├── Validate resources
├── Create Incus node
├── Install K3s
├── Join node
├── Validate cluster
└── Complete
```

---

# 16. PROTECTION

Kubernetes deve integrar-se à camada existente:

```text
Protection
├── Backups
├── Repositories
├── Policies
├── Recovery Points
└── Disaster Recovery
```

Não criar:

```text
Kubernetes Backups
```

como sistema separado.

Futuramente:

```text
Protection
└── Policies
    └── Kubernetes workloads
```

poderá permitir políticas de backup de workloads Kubernetes.

Nesta primeira fase, não implementar backup Kubernetes se o backend ainda não possuir suporte real.

---

# 17. OBSERVABILITY

Kubernetes deve integrar-se diretamente com:

```text
Observability
├── Overview
├── Metrics
├── Logs
├── Events
├── Alerts
├── Health
└── Capacity
```

Não criar:

```text
Kubernetes Monitoring
```

como sistema paralelo.

Exemplo:

```text
Observability
└── Metrics
    │
    ├── OpenVCP Hosts
    ├── Incus Containers
    └── Kubernetes Nodes
```

E:

```text
Observability
└── Events
    │
    ├── OpenVCP Events
    └── Kubernetes Events
```

---

# 18. ADMINISTRATION

Kubernetes deve respeitar:

```text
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
```

Não criar RBAC Kubernetes paralelo para administrar acesso ao OpenVCP.

São dois níveis distintos:

```text
OpenVCP RBAC
        │
        ▼
Permissões para administrar Kubernetes
        │
        ▼
Kubernetes RBAC
        │
        ▼
Permissões dentro do cluster
```

O OpenVCP controla quem pode administrar o cluster.

O Kubernetes controla permissões internas aos recursos Kubernetes.

---

# 19. INTEGRATIONS

A UI já possui:

```text
Administration
└── Integrations
```

Esse local deve continuar sendo utilizado para integrações externas.

Exemplo já existente:

```text
Administration
└── Integrations
    └── Proxmox Backup Server
```

Não colocar K3s como uma "integração externa" simplesmente porque é Kubernetes.

K3s é uma capacidade nativa do OpenVCP.

Porém integrações externas utilizadas pelo Kubernetes poderão futuramente aparecer aqui.

Exemplo:

```text
Administration
└── Integrations
    ├── Proxmox Backup Server
    ├── Container Registry
    └── External Kubernetes Registry
```

somente quando realmente existirem.

---

# 20. UI FINAL ESPERADA

A navegação principal NÃO deve ser modificada para adicionar:

```text
Kubernetes
```

O menu permanece exatamente:

```text
Overview

Infrastructure
├── Datacenters
├── Zones
├── Clusters
├── Hosts
├── Storage
├── Networks
└── Services

Workloads
├── Containers
├── Virtual Machines
├── Images
├── Templates
└── Snapshots

Resources
├── Virtual Data Centers
├── Resource Pools
├── Quotas
├── Compute
├── Memory
└── IP Addresses

Operations
├── Tasks
├── Jobs
├── Migrations
└── Recovery

Protection
├── Backups
├── Repositories
├── Policies
├── Recovery Points
└── Disaster Recovery

Observability
├── Overview
├── Metrics
├── Logs
├── Events
├── Alerts
├── Health
└── Capacity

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
```

Essa estrutura deve ser preservada.

---

# 21. ONDE O KUBERNETES APARECE NA UI

O Kubernetes deve aparecer principalmente através dos detalhes dos recursos existentes.

Exemplo:

```text
Infrastructure
└── Clusters
    └── Compute-Cluster-01
        │
        ├── Overview
        ├── Hosts
        ├── Storage
        ├── Networks
        │
        └── Kubernetes
            └── Production
                ├── Overview
                ├── Node Pools
                ├── Nodes
                ├── Namespaces
                ├── Workloads
                ├── Services
                ├── Ingress
                └── Storage
```

Também pode haver acesso contextual a Kubernetes a partir de:

```text
Workloads → Containers
```

quando o container for identificado como:

```text
Kubernetes Node
```

---

# 22. KUBERNETES COMO PLATFORM LAYER

O conceito arquitetural correto é:

```text
OpenVCP
│
├── Infrastructure Layer
│
├── Resource Layer
│
├── Workload Layer
│
├── Protection Layer
│
├── Operations Layer
│
├── Observability Layer
│
└── Platform Services
      │
      └── Kubernetes
            │
            └── K3s
```

Portanto Kubernetes não é um substituto de:

```text
Infrastructure
```

nem de:

```text
Workloads
```

Ele é uma **camada de plataforma que utiliza ambos**.

---

# 23. BACKEND DOMAIN

No backend, criar o módulo:

```text
com.openvcp.manager.kubernetes
```

com entidades principais:

```text
KubernetesCluster
KubernetesNodePool
KubernetesNode
```

e abstrações:

```text
K3sClient
KubernetesClient
KubernetesProvisioningService
KubernetesClusterService
KubernetesNodeService
KubernetesNodePoolService
KubernetesReconciliationService
```

Os nomes devem ser adaptados aos padrões existentes do projeto.

---

# 24. ARQUITETURA DE EXECUÇÃO

A arquitetura final deverá ser:

```text
OpenVCP UI
      │
      ▼
OpenVCP API
      │
      ▼
OpenVCP Manager
      │
      ├── Infrastructure Services
      ├── Workload Services
      ├── Resource Services
      ├── Protection Services
      ├── Operations Services
      ├── Observability Services
      │
      └── Kubernetes Services
               │
               ▼
        OpenVCP Agent / Incus
               │
               ▼
        Incus Containers
               │
               ▼
              K3s
               │
               ▼
        Kubernetes API
```

---

# 25. REGRA FUNDAMENTAL DE IMPLEMENTAÇÃO

Não alterar a UI atual para simplesmente criar:

```text
Kubernetes
```

como uma nova categoria.

A implementação deve **encaixar Kubernetes na arquitetura já existente**.

O backend pode ter um módulo Kubernetes completamente separado tecnicamente:

```text
openvcp-manager
└── kubernetes
```

mas a experiência do usuário deve permanecer integrada à taxonomia OpenVCP existente.

---

# 26. PRINCÍPIO DE NÃO-MOCK

Toda informação Kubernetes deve ser real.

Não utilizar:

```text
fake clusters
fake nodes
fake pods
fake namespaces
fake metrics
fake IPs
fake status
fake storage
```

Dados devem vir de:

```text
PostgreSQL
Incus API
OpenVCP Agent
K3s
Kubernetes API
OpenVCP Observability
```

Quando algo não estiver implementado:

```text
NOT_IMPLEMENTED
```

Quando não estiver disponível:

```text
UNAVAILABLE
```

Nunca inventar dados para preencher a UI.

---

# 27. K3S

A primeira distribuição será:

```text
K3s
```

Mas o domínio deve ser genérico:

```text
KubernetesCluster
```

com:

```text
distribution = K3S
```

Não criar:

```text
K3sCluster
```

como entidade principal.

---

# 28. K3S EXECUTANDO SOBRE INCUS

Não instalar K3s diretamente no host.

Arquitetura:

```text
Rocky Linux
│
└── Incus
    │
    ├── k8s-prod-cp01
    ├── k8s-prod-cp02
    ├── k8s-prod-cp03
    ├── k8s-prod-worker01
    ├── k8s-prod-worker02
    └── k8s-prod-worker03
```

Cada node deve ser um workload real.

---

# 29. CLUSTER LIFECYCLE

Implementar:

```text
Create
Provision
Configure
Join
Validate
Ready
Reconcile
Upgrade
Stop
Start
Delete
```

Operações longas devem utilizar:

```text
Operations → Tasks
```

O estado real deve ser refletido no backend.

---

# 30. DATABASE

Utilizar:

```text
PostgreSQL
Spring Data JPA
Hibernate
Flyway
HikariCP
```

Não acessar banco interno do Incus.

Criar migrations seguindo a numeração atual do projeto.

---

# 31. SEGURANÇA

Nunca armazenar ou retornar secrets de maneira insegura.

Especial atenção para:

```text
Kubeconfig
K3s token
Certificates
Private keys
Kubernetes secrets
```

Nunca colocar esses dados em logs.

---

# 32. RECONCILIATION

O Manager deverá comparar:

```text
OpenVCP DB
      ↕
Incus
      ↕
Kubernetes API
```

Detectar divergências.

Exemplo:

```text
OpenVCP:
worker01 READY

Incus:
worker01 STOPPED

Kubernetes:
worker01 NotReady
```

Resultado:

```text
Cluster = DEGRADED
```

Não mascarar inconsistências.

---

# 33. TESTES

Implementar testes reais para:

```text
Domain
Repository
Service
Controller
Provisioning
Incus integration
Kubernetes integration
Security
Authorization
Reconciliation
Tasks
Database
```

Não utilizar mocks para mascarar funcionalidades não implementadas.

---

# 34. DOCUMENTAÇÃO

Documentar:

```text
docs/kubernetes/
├── architecture.md
├── k3s.md
├── cluster-lifecycle.md
├── node-pools.md
├── networking.md
├── storage.md
├── security.md
├── api.md
└── troubleshooting.md
```

A documentação deve refletir apenas funcionalidades realmente implementadas.

---

# 35. ORDEM DE IMPLEMENTAÇÃO

## Fase 1 — Análise

Antes de alterar qualquer código:

```text
Inspect
Analyze
Understand
```

Inspecionar:

```text
Entities
Repositories
Services
Controllers
Tasks
Jobs
Events
Audit
RBAC
Incus
Agent
Storage
Network
Flyway
Tests
```

---

## Fase 2 — Design

Definir:

```text
Domain
Database
API
Provisioning
Lifecycle
Security
Reconciliation
UI contract
```

---

## Fase 3 — Domain

Implementar:

```text
KubernetesCluster
KubernetesNodePool
KubernetesNode
```

---

## Fase 4 — Database

Criar:

```text
Flyway migrations
```

---

## Fase 5 — Services

Implementar:

```text
ClusterService
NodePoolService
NodeService
```

---

## Fase 6 — K3s

Implementar:

```text
K3s provisioning
K3s installation
K3s join
K3s validation
```

---

## Fase 7 — Incus

Integrar com:

```text
Incus
OpenVCP Agent
```

---

## Fase 8 — Kubernetes API

Implementar leitura real de:

```text
Cluster
Nodes
Namespaces
Pods
Deployments
Services
Ingress
PV
PVC
```

---

## Fase 9 — Reconciliation

Implementar:

```text
KubernetesClusterReconciler
```

---

## Fase 10 — REST API

Expor APIs seguindo os padrões existentes.

---

## Fase 11 — Tests

Executar:

```bash
./mvnw test
```

ou o mecanismo de build já utilizado pelo projeto.

---

# 36. CRITÉRIO DE SUCESSO

Ao final, deve ser possível:

```text
OpenVCP
  ↓
Infrastructure
  ↓
Clusters
  ↓
Selecionar Infrastructure Cluster
  ↓
Kubernetes
  ↓
Create Kubernetes Cluster
  ↓
Selecionar K3s
  ↓
Definir Control Plane
  ↓
Definir Worker Nodes
  ↓
Selecionar Network
  ↓
Selecionar Storage
  ↓
Provision
  ↓
OpenVCP Tasks
  ↓
Incus Containers
  ↓
K3s
  ↓
Kubernetes Cluster READY
```

E então:

```text
Kubernetes Cluster
│
├── Overview
├── Node Pools
├── Nodes
├── Namespaces
├── Workloads
├── Services
├── Ingress
└── Storage
```

sem criar uma nova categoria global no menu principal.

---

# 37. INSTRUÇÃO FINAL PARA O OPENCODE

Comece pela análise do `openvcp-manager`.

Antes de implementar:

1. Inspecione toda a arquitetura atual.
2. Identifique como Infrastructure é modelada.
3. Identifique Datacenter, Zone, Cluster e Host.
4. Identifique Tenant/Organization/Project.
5. Identifique Workloads.
6. Identifique Containers.
7. Identifique Storage.
8. Identifique Networks.
9. Identifique Tasks.
10. Identifique Jobs.
11. Identifique Recovery.
12. Identifique Protection.
13. Identifique Observability.
14. Identifique RBAC.
15. Identifique Audit.
16. Identifique Incus integration.
17. Identifique OpenVCP Agent integration.
18. Identifique Flyway.
19. Identifique testes.
20. Identifique os contratos utilizados atualmente pela UI.

Depois apresente:

```text
CURRENT ARCHITECTURE

KUBERNETES DOMAIN DESIGN

KUBERNETES → OPENVCP UI MAPPING

DATABASE DESIGN

API DESIGN

K3S PROVISIONING FLOW

INCUS INTEGRATION

TASK FLOW

SECURITY MODEL

RECONCILIATION MODEL

IMPLEMENTATION PLAN

RISKS
```

Somente depois iniciar a implementação.

---

# REGRAS ABSOLUTAS

```text
REAL DATA ONLY
NO MOCKS
NO FAKE STATE
NO FAKE KUBERNETES
NO FAKE CLUSTERS
NO HARDCODED INFRASTRUCTURE
NO DIRECT INCUS DATABASE ACCESS
NO K3S DIRECTLY ON HOST
NO PARALLEL TENANT SYSTEM
NO PARALLEL RBAC SYSTEM FOR OPENVCP
NO PARALLEL TASK SYSTEM
NO PARALLEL OBSERVABILITY SYSTEM
NO PARALLEL BACKUP SYSTEM
NO SECRETS IN LOGS
NO INCOMPLETE FEATURES MARKED AS READY
DO NOT CREATE A GLOBAL KUBERNETES MENU
DO NOT BREAK THE EXISTING OPENVCP UI TAXONOMY
```

O Kubernetes deve ser implementado como uma **Platform Layer nativa do OpenVCP**, utilizando os recursos de Infrastructure, Workloads, Resources, Operations, Protection, Observability e Administration já existentes.

O objetivo é evoluir o OpenVCP para uma plataforma capaz de provisionar e administrar Kubernetes/K3s sem transformar o projeto em uma simples interface para K3s.
