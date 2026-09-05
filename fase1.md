# OpenVCP — Fase 1

## Foundation / Appliance Base

**Projeto:** OpenVCP — Open Virtual Compute Platform
**Fase:** 1 — Foundation / Appliance Base
**Status:** Planejamento / Implementação
**Engine:** Incus
**Backend:** Spring Boot
**Frontend:** React + TypeScript
**Database:** PostgreSQL
**CLI:** `ovc`

---

# 1. Objetivo

A Fase 1 tem como objetivo construir a **primeira versão funcional do OpenVCP**, estabelecendo a fundação da plataforma e da arquitetura de componentes.

Ao final desta fase, o ambiente deverá possuir:

* Linux como sistema operacional base;
* Incus instalado e operacional;
* OpenVCP Agent executando diretamente no host;
* componentes do ecossistema executando em LXCs independentes;
* PostgreSQL para o estado do OpenVCP;
* Control Plane baseado em Spring Boot;
* API REST;
* frontend React + TypeScript;
* descoberta real de hosts, VMs e containers;
* gerenciamento básico através da plataforma;
* CLI `ovc`;
* GitOps;
* CI/CD;
* documentação;
* testes;
* observabilidade básica;
* nenhuma informação simulada ou fictícia.

A Fase 1 deve resultar em um **OpenVCP funcional**, e não em uma demonstração visual.

---

# 2. Princípio Fundamental

> **Não simular infraestrutura.**

Todos os dados apresentados pelo OpenVCP devem representar o estado real do ambiente.

Não será permitido:

* mock de hosts;
* mock de VMs;
* mock de containers;
* mock de storage;
* mock de redes;
* mock de usuários;
* mock de tarefas;
* mock de eventos;
* dados hardcoded;
* dashboards com números fictícios;
* respostas falsas de API;
* estados simulados;
* `DEMO_MODE`;
* fallback silencioso para dados fictícios.

Se uma funcionalidade ainda não estiver implementada, o sistema deve informar explicitamente:

```text
NOT_IMPLEMENTED
```

ou:

```text
UNAVAILABLE
```

ou retornar HTTP apropriado, como:

```text
501 Not Implemented
```

---

# 3. Arquitetura da Fase 1

A arquitetura física da Fase 1 será baseada em:

```text
OpenVCP Host
│
├── Linux
│
├── OpenVCP Agent
│   └── executado diretamente no host
│
├── Incus
│   └── executado diretamente no host
│
├── LXC: OpenVCP
│
├── LXC: OpenVDC
│
├── LXC: OpenVP
│
├── LXC: OpenVCP Manager
│
├── LXC: OpenVCP UI
│
├── LXC: OpenVCP API
│
├── LXC: OpenVCP Database
│
├── LXC: OpenVCP Terraform Provider
│
├── LXC: OpenVCP Appliance
│
├── LXC: OpenVCP Observability
│
└── LXC: OpenVCP Documentation
│
└── Workloads
    ├── VMs
    └── LXCs
```

O CLI `ovc` será um binário instalado diretamente no host Rocky Linux 10.2, onde o Incus também será executado.

---

# 4. Componentes

## 4.1 OpenVCP

Responsável pelo núcleo da plataforma.

```text
LXC: openvcp
```

Funções iniciais:

* configuração central;
* integração dos componentes;
* identidade da plataforma;
* estado geral;
* configuração global;
* coordenação dos módulos.

---

# 4.2 OpenVDC

Responsável pelo domínio de infraestrutura.

```text
LXC: openvdc
```

Responsabilidades:

* Datacenter;
* Cluster;
* Hosts;
* Resource Pools;
* Projects;
* Tenants;
* Quotas;
* organização dos recursos.

---

# 4.3 OpenVP

Responsável pelo domínio de virtualização.

```text
LXC: openvp
```

Responsabilidades:

* VMs;
* Containers;
* Images;
* Templates;
* Snapshots;
* Clones;
* operações de workload;
* ciclo de vida das workloads.

---

# 4.4 OpenVCP Agent

O Agent **não será executado em LXC**.

```text
HOST
└── OpenVCP Agent
```

O Agent executará diretamente no Linux host.

Responsabilidades:

* comunicação com o Control Plane;
* comunicação com Incus;
* coleta de informações do host;
* coleta de recursos;
* execução de operações autorizadas;
* health checks;
* coleta de métricas;
* eventos;
* tarefas;
* integração com sistema operacional.

O Agent deverá possuir acesso suficiente para operar o host e o Incus de forma segura.

---

# 4.5 OpenVCP Manager

Control Plane da plataforma.

```text
LXC: openvcp-manager
```

Tecnologia:

```text
Spring Boot
Java
Spring Data JPA
Hibernate
HikariCP
Flyway
```

Responsabilidades:

* lógica de negócio;
* autenticação;
* autorização;
* coordenação;
* gerenciamento de tarefas;
* gerenciamento de eventos;
* integração com os módulos;
* persistência;
* comunicação com Agent;
* exposição da API.

---

# 4.6 OpenVCP UI

Frontend da plataforma.

```text
LXC: openvcp-ui
```

Tecnologias:

```text
React
TypeScript
```

Responsabilidades:

* Dashboard;
* Datacenter;
* Hosts;
* VMs;
* Containers;
* Storage;
* Network;
* Tasks;
* Events;
* Users;
* Projects;
* configurações;
* administração.

A UI deverá consumir dados reais através da API.

---

# 4.7 OpenVCP API

API REST pública da plataforma.

```text
LXC: openvcp-api
```

Responsabilidades:

* REST API;
* autenticação;
* autorização;
* operações de infraestrutura;
* consulta de recursos;
* gerenciamento de workloads;
* tarefas;
* eventos;
* integração externa.

A API será a interface oficial para:

```text
UI
CLI
Terraform
Integrações externas
Automação
```

---

# 4.8 OpenVCP Database

Banco oficial do OpenVCP.

```text
LXC: openvcp-db
└── PostgreSQL
```

O PostgreSQL armazenará:

* usuários;
* grupos;
* RBAC;
* projetos;
* tenants;
* hosts;
* clusters;
* recursos;
* tarefas;
* eventos;
* auditoria;
* configurações;
* metadados da plataforma.

## Importante

O PostgreSQL do OpenVCP **não substitui o banco interno do Incus**.

O OpenVCP não deverá manipular diretamente o banco interno do Incus.

A integração deverá utilizar as APIs e interfaces suportadas pelo Incus.

---

# 4.9 OpenVCP Terraform Provider

Provider oficial Terraform.

```text
LXC: openvcp-terraform
```

Responsabilidade:

permitir gerenciamento de recursos OpenVCP através de Infrastructure as Code.

Exemplo futuro:

```hcl
resource "openvcp_vm" "example" {
  name   = "vm01"
  cpu    = 4
  memory = "8GiB"
}
```

Na Fase 1 será estabelecida apenas a fundação necessária.

O provider completo não faz parte do escopo desta fase.

---

# 4.10 OpenVCP Appliance

Componente responsável pelo ciclo de vida do appliance.

```text
LXC: openvcp-appliance
```

Responsabilidades:

* instalação;
* configuração;
* bootstrap;
* upgrade;
* recovery;
* validação;
* diagnóstico;
* health checks;
* gerenciamento do ambiente OpenVCP.

---

# 4.11 OpenVCP Observability

Componente de observabilidade.

```text
LXC: openvcp-observability
```

Responsabilidades:

* métricas;
* dashboards;
* monitoramento;
* alertas;
* logs;
* health;
* capacidade;
* performance.

Base inicial:

```text
Prometheus
Grafana
```

Outros componentes poderão ser adicionados posteriormente.

---

# 4.12 OpenVCP Documentation

Portal/documentação técnica.

```text
LXC: openvcp-docs
```

Responsabilidades:

* documentação;
* arquitetura;
* API;
* operação;
* instalação;
* troubleshooting;
* desenvolvimento;
* segurança;
* administração.

A documentação será tratada como código e versionada no Git.

---

# 4.13 CLI — `ovc`

O CLI oficial será chamado:

```text
ovc
```

Não haverá um LXC exclusivo para o CLI.

Instalação:

```text
/usr/local/bin/ovc
```

Exemplos:

```bash
ovc host list
ovc cluster list
ovc vm list
ovc vm create
ovc vm start
ovc vm stop
ovc container list
ovc storage list
ovc network list
ovc project list
ovc tenant list
ovc task list
ovc event list
```

O CLI consumirá a API oficial do OpenVCP.

---

# 5. Fluxo de Comunicação

A arquitetura lógica será:

```text
                        Browser
                           │
                           ▼
                  ┌─────────────────┐
                  │   OpenVCP UI    │
                  │      LXC        │
                  └────────┬────────┘
                           │
                           ▼
                  ┌─────────────────┐
                  │  OpenVCP API    │
                  │      LXC        │
                  └────────┬────────┘
                           │
                           ▼
                  ┌─────────────────┐
                  │ OpenVCP Manager  │
                  │      LXC        │
                  └───────┬─────────┘
                          │
              ┌───────────┼───────────┐
              │           │           │
              ▼           ▼           ▼
          PostgreSQL   OpenVDC      OpenVP
             LXC          LXC         LXC
                          │           │
                          └─────┬─────┘
                                │
                                ▼
                       OpenVCP Agent
                          HOST Linux
                                │
                                ▼
                              Incus
                                │
                   ┌────────────┴────────────┐
                   ▼                         ▼
                  VMs                       LXCs
```

---

# 6. Relação com Incus

O Incus permanece como **engine de virtualização**.

```text
OpenVCP
   │
   ▼
OpenVCP Agent
   │
   ▼
Incus
   │
   ├── VM
   └── Container
```

O OpenVCP não deve recriar funcionalidades já existentes no Incus sem necessidade.

O papel do OpenVCP é fornecer:

* gerenciamento;
* abstração;
* organização;
* multi-tenant;
* RBAC;
* UI;
* API;
* automação;
* observabilidade;
* operação;
* experiência de plataforma.

---

# 7. Banco de Dados

Arquitetura:

```text
openvcp-db
└── PostgreSQL
```

Aplicações:

```text
OpenVCP Manager
        │
        ▼
   PostgreSQL
```

Migrações:

```text
Flyway
```

ORM:

```text
Hibernate / Spring Data JPA
```

Não haverá acesso direto do OpenVCP ao banco interno do Incus.

---

# 8. Estrutura Inicial de Containers

A Fase 1 deverá produzir pelo menos:

```text
LXC 101  openvcp
LXC 102  openvdc
LXC 103  openvp
LXC 104  openvcp-manager
LXC 105  openvcp-ui
LXC 106  openvcp-api
LXC 107  openvcp-db
LXC 108  openvcp-terraform
LXC 109  openvcp-appliance
LXC 110  openvcp-observability
LXC 111  openvcp-docs
```

Os IDs são apenas uma referência inicial de laboratório e poderão ser definidos pelo instalador/appliance.

O Agent e o Incus não possuem LXC próprio:

```text
HOST
├── OpenVCP Agent
└── Incus
```

---

# 9. Fases de Implementação da Fase 1

## F1.01 — Repository Foundation

Criar:

```text
README.md
LICENSE
CONTRIBUTING.md
SECURITY.md
CODE_OF_CONDUCT.md
```

Estrutura inicial do repositório.

---

## F1.02 — GitOps

Implementar:

* Git como Source of Truth;
* branches;
* Conventional Commits;
* SemVer;
* tags;
* releases;
* GitHub Actions;
* CI/CD;
* versionamento completo;
* infraestrutura como código.

Documento:

```text
gitops.md
```

---

## F1.03 — Anti-Mock Policy

Implementar e documentar política contra:

* mocks em produção;
* dados fictícios;
* APIs falsas;
* dashboards falsos;
* estados simulados.

Documento:

```text
anti-mock.md
```

---

## F1.04 — OpenVCP Agent

Implementar o Agent diretamente no host.

Funções iniciais:

* identificação do host;
* CPU;
* memória;
* disco;
* rede;
* uptime;
* versão do Incus;
* health;
* comunicação segura com Manager.

---

## F1.05 — Incus Integration

Implementar integração real com Incus.

Inicialmente:

```text
List servers
List instances
Get instance
Get resources
Get state
```

---

## F1.06 — OpenVCP Manager

Criar aplicação Spring Boot.

Responsabilidades iniciais:

* configuração;
* autenticação básica;
* integração com API;
* integração com Agent;
* persistência;
* tarefas;
* eventos;
* health.

---

## F1.07 — PostgreSQL

Criar:

```text
openvcp-db
```

Implementar:

* PostgreSQL;
* schema inicial;
* Flyway;
* migrations;
* conexão segura;
* backup básico.

---

## F1.08 — OpenVCP / OpenVDC / OpenVP

Criar os componentes iniciais:

```text
openvcp
openvdc
openvp
```

Cada um em seu próprio LXC.

Estabelecer comunicação entre os componentes através de APIs internas bem definidas.

---

## F1.09 — Host Registration

Registrar hosts reais.

Exemplo:

```text
Host
├── hostname
├── CPU
├── Memory
├── Storage
├── Network
├── Incus version
└── Status
```

---

## F1.10 — VM Discovery

Descobrir VMs reais através do Incus.

---

## F1.11 — Container Discovery

Descobrir containers reais através do Incus.

---

## F1.12 — OpenVCP UI

Criar frontend:

```text
React
TypeScript
```

Implementar:

* Login;
* Dashboard;
* Hosts;
* VMs;
* Containers;
* Tasks;
* Events;
* Health.

---

## F1.13 — Branding

Aplicar identidade visual oficial do OpenVCP.

Documento:

```text
branding.md
```

---

## F1.14 — Dashboard

Dashboard utilizando exclusivamente dados reais.

Indicadores iniciais:

```text
Hosts
VMs
Containers
CPU
Memory
Storage
Network
Tasks
Health
```

---

## F1.15 — Tasks

Implementar tarefas reais:

```text
Create
Start
Stop
Restart
Delete
Snapshot
Clone
```

Somente operações efetivamente executadas poderão ser marcadas como concluídas.

---

## F1.16 — Events

Registrar:

* eventos do sistema;
* eventos de workloads;
* alterações administrativas;
* erros;
* operações.

---

## F1.17 — Health

Implementar health checks:

```text
OpenVCP
Manager
API
Database
Agent
Incus
UI
Observability
```

---

## F1.18 — Service Management

Implementar gerenciamento dos componentes:

```text
openvcp
openvdc
openvp
openvcp-manager
openvcp-ui
openvcp-api
openvcp-db
openvcp-terraform
openvcp-appliance
openvcp-observability
openvcp-docs
```

---

## F1.19 — Appliance

Criar estrutura inicial do appliance.

Responsabilidades:

* instalação;
* bootstrap;
* configuração;
* validação;
* upgrade;
* recovery.

---

## F1.20 — CI/CD

Implementar pipelines para:

```text
Backend
Frontend
Agent
CLI
Terraform Provider
Containers
Appliance
Documentation
```

---

## F1.21 — Tests

Implementar:

* unit tests;
* integration tests;
* API tests;
* Agent tests;
* frontend tests;
* integração real com Incus quando aplicável.

---

## F1.22 — Security

Implementar fundação de segurança:

* TLS;
* autenticação;
* autorização;
* RBAC inicial;
* secrets management;
* auditoria;
* princípio do menor privilégio.

---

## F1.23 — API

Definir API REST oficial.

Documentação:

```text
OpenAPI
```

A API será utilizada por:

```text
UI
ovc
Terraform
integrações externas
```

---

## F1.24 — CLI `ovc`

Criar a fundação do CLI:

```text
ovc
```

O CLI deverá consumir exclusivamente a API oficial.

Não deverá acessar diretamente:

```text
PostgreSQL
Incus database
filesystem interno dos componentes
```

---

## F1.25 — Terraform Provider

Criar a fundação do provider.

Implementação completa fica para fase posterior.

---

## F1.26 — Observability

Criar:

```text
openvcp-observability
```

Implementar fundação para:

* Prometheus;
* Grafana;
* métricas;
* dashboards;
* health;
* logs.

---

## F1.27 — Documentation

Criar:

```text
openvcp-docs
```

Publicar documentação inicial:

* arquitetura;
* instalação;
* operação;
* API;
* Agent;
* Incus;
* troubleshooting;
* desenvolvimento.

---

# 10. Estrutura do Repositório

```text
openvcp/
│
├── backend/
│   ├── openvcp-manager/
│   ├── openvcp-api/
│   ├── openvcp/
│   ├── openvdc/
│   └── openvp/
│
├── frontend/
│   └── openvcp-ui/
│
├── agent/
│   └── openvcp-agent/
│
├── cli/
│   └── ovc/
│
├── terraform/
│   └── terraform-provider-openvcp/
│
├── appliance/
│   ├── installer/
│   ├── system/
│   ├── templates/
│   └── images/
│
├── observability/
│   ├── prometheus/
│   ├── grafana/
│   └── dashboards/
│
├── database/
│   └── migrations/
│
├── docs/
│   ├── architecture/
│   ├── openvcp/
│   ├── openvdc/
│   ├── openvp/
│   ├── agent/
│   ├── api/
│   ├── database/
│   ├── security/
│   ├── operations/
│   └── development/
│
├── tests/
│
├── scripts/
│
├── .github/
│   └── workflows/
│
├── README.md
├── LICENSE
├── CONTRIBUTING.md
├── SECURITY.md
├── CODE_OF_CONDUCT.md
├── gitops.md
├── anti-mock.md
├── branding.md
└── fase1.md
```

---

# 11. Critérios de Aceitação

A Fase 1 somente será considerada concluída quando:

* [ ] repositório estruturado;
* [ ] GitOps implementado;
* [ ] anti-mock implementado;
* [ ] Linux host preparado;
* [ ] Incus operacional;
* [ ] OpenVCP Agent operacional;
* [ ] OpenVCP em LXC;
* [ ] OpenVDC em LXC;
* [ ] OpenVP em LXC;
* [ ] Manager em LXC;
* [ ] UI em LXC;
* [ ] API em LXC;
* [ ] PostgreSQL em LXC;
* [ ] Terraform Provider em LXC;
* [ ] Appliance em LXC;
* [ ] Observability em LXC;
* [ ] Documentation em LXC;
* [ ] `ovc` funcional;
* [ ] comunicação entre componentes funcionando;
* [ ] hosts reais descobertos;
* [ ] VMs reais descobertas;
* [ ] containers reais descobertos;
* [ ] dashboard com dados reais;
* [ ] tasks reais;
* [ ] events reais;
* [ ] health checks reais;
* [ ] API documentada;
* [ ] CI/CD funcionando;
* [ ] testes implementados;
* [ ] segurança básica implementada;
* [ ] documentação disponível;
* [ ] nenhum mock em produção;
* [ ] nenhum dado fictício;
* [ ] nenhum segredo versionado.

---

# 12. Fora do Escopo da Fase 1

Não fazem parte da conclusão da Fase 1:

* cluster multi-node completo;
* HA completo;
* live migration;
* distributed storage;
* Ceph;
* SDN avançado;
* multi-region;
* federation;
* billing;
* marketplace;
* backup/DR completo;
* RBAC avançado;
* SSO/LDAP/OIDC completo;
* Terraform Provider completo;
* CLI `ovc` completo;
* advanced monitoring;
* advanced alerting;
* automação avançada.

Esses recursos serão desenvolvidos nas fases seguintes.

---

# 13. Resultado Esperado

Ao final da Fase 1 deverá existir um ambiente funcional semelhante a:

```text
                         OpenVCP
                            │
          ┌─────────────────┼─────────────────┐
          │                 │                 │
          ▼                 ▼                 ▼
       OpenVDC            OpenVP          Manager
         LXC                LXC              LXC
          │                 │                 │
          └─────────────────┼─────────────────┘
                            │
                            ▼
                       OpenVCP API
                            │
                 ┌──────────┴──────────┐
                 ▼                     ▼
          PostgreSQL LXC          Agent HOST
                                       │
                                       ▼
                                     Incus
                                       │
                              ┌────────┴────────┐
                              ▼                 ▼
                             VMs               LXCs
```

Com:

```text
OpenVCP UI             → LXC
OpenVCP API            → LXC
OpenVCP Manager        → LXC
OpenVCP                → LXC
OpenVDC                 → LXC
OpenVP                  → LXC
OpenVCP Database       → LXC
OpenVCP Terraform     → LXC
OpenVCP Appliance      → LXC
OpenVCP Observability  → LXC
OpenVCP Documentation  → LXC

OpenVCP Agent          → HOST
Incus                  → HOST
ovc                    → BINÁRIO
```

---

# 14. Próxima Fase

A **Fase 2** deverá evoluir a fundação para uma plataforma de infraestrutura propriamente dita, incluindo:

* cluster;
* múltiplos hosts;
* OpenVDC completo;
* OpenVP completo;
* resource pools;
* storage;
* network;
* templates;
* images;
* snapshots;
* clone;
* migration;
* quotas;
* tenants;
* projects;
* RBAC;
* HA;
* gerenciamento distribuído.

---

# 15. Definição da Fase 1

> **A Fase 1 termina quando o OpenVCP consegue executar como uma plataforma real, modular e funcional sobre Linux + Incus, com seus componentes isolados em LXCs, Agent no host, banco PostgreSQL próprio, API, UI e CLI ****`ovc`****, sem depender de dados simulados.**

**Não queremos uma tela que pareça um hypervisor.**

Queremos começar a construir o **hypervisor management platform de verdade**.
