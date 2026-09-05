# OpenVCP — Componentes da Infraestrutura e Funcionalidades

## 1. Objetivo

Este documento descreve os principais componentes que formam a infraestrutura do **OpenVCP — Open Virtual Compute Platform**, apresentando o nome completo, função, responsabilidade e localização de cada componente dentro da arquitetura.

A arquitetura foi projetada com separação de responsabilidades entre:

* Interface de usuário;
* API;
* Control Plane;
* Serviços de domínio;
* Banco de dados;
* Automação;
* Appliance;
* Observabilidade;
* Documentação;
* Agente de infraestrutura;
* Hypervisor/Virtualização.

---

# 2. Visão geral da infraestrutura

A infraestrutura do OpenVCP é composta por componentes executados em containers Incus e componentes executados diretamente no host Rocky Linux.

```text
                         OPENVCP PLATFORM
                               │
                 ┌─────────────┴─────────────┐
                 │                           │
             Usuários                   Automação
                 │                     Terraform / CLI
                 ▼                           │
        ┌─────────────────┐                  │
        │   OpenVCP UI    │                  │
        │ React + TypeScript                 │
        └────────┬────────┘                  │
                 │                           │
                 └─────────────┬─────────────┘
                               ▼
                    ┌────────────────────┐
                    │   OpenVCP API      │
                    │    REST API        │
                    └─────────┬──────────┘
                              │
                              ▼
                    ┌────────────────────┐
                    │  OpenVCP Manager   │
                    │   Control Plane    │
                    └──────┬─────┬───────┘
                           │     │
              ┌────────────┘     └────────────┐
              ▼                               ▼
       ┌─────────────┐                 ┌─────────────┐
       │   OpenVDC   │                 │    OpenVP   │
       │ Datacenter  │                 │  Workloads  │
       └─────────────┘                 └──────┬──────┘
                                             │
                                             ▼
                                      ┌──────────────┐
                                      │ OpenVCP Agent│
                                      │  Host Rocky  │
                                      └──────┬───────┘
                                             │
                                             ▼
                                      ┌──────────────┐
                                      │    Incus     │
                                      └──────┬───────┘
                                             │
                                    ┌────────┴────────┐
                                    │                 │
                                   VMs            Containers


     ┌──────────────────┐
     │   OpenVCP DB     │
     │    PostgreSQL    │
     └──────────────────┘

     ┌──────────────────┐
     │  Observability   │
     │ Prometheus/Grafana│
     └──────────────────┘

     ┌──────────────────┐
     │ OpenVCP Appliance│
     └──────────────────┘

     ┌──────────────────┐
     │   OpenVCP Docs   │
     └──────────────────┘
```

---

# 3. Componentes da infraestrutura

## 3.1 OpenVCP Core

**Nome:** OpenVCP Core
**Container:** `openvcp`
**IP:** `10.124.0.10`

### Função

É o núcleo lógico da plataforma OpenVCP.

É responsável pelas funções globais que não pertencem especificamente ao gerenciamento de datacenter ou aos workloads.

### Responsabilidades

* Configuração global da plataforma;
* Estado global;
* Identidade;
* Integrações;
* Coordenação entre componentes;
* Configurações gerais;
* Informações globais do ambiente.

### Papel na arquitetura

```text
OpenVCP Core
     │
     ├── Configuração
     ├── Identidade
     ├── Estado global
     ├── Integrações
     └── Coordenação
```

---

# 3.2 OpenVDC — Open Virtual Datacenter

**Nome completo:** Open Virtual Datacenter
**Container:** `openvdc`
**IP:** `10.124.0.11`

### Função

Responsável pelo gerenciamento da infraestrutura lógica de datacenter.

O OpenVDC representa a camada responsável por organizar os recursos físicos e lógicos disponíveis para a plataforma.

### Responsabilidades

* Datacenters;
* Clusters;
* Hosts;
* Resource Pools;
* Tenants;
* Projects;
* Quotas;
* Organização dos recursos;
* Inventário de infraestrutura.

### Papel na arquitetura

```text
OpenVDC
   │
   ├── Datacenter
   ├── Cluster
   ├── Hosts
   ├── Resource Pools
   ├── Tenants
   ├── Projects
   └── Quotas
```

---

# 3.3 OpenVP — Open Virtual Platform

**Nome completo:** Open Virtual Platform
**Container:** `openvp`
**IP:** `10.124.0.12`

### Função

Responsável pelo gerenciamento dos workloads de computação da plataforma.

É a camada que representa as máquinas virtuais e containers disponibilizados pelo OpenVCP.

### Responsabilidades

* Máquinas virtuais;
* Containers;
* Imagens;
* Templates;
* Snapshots;
* Clones;
* Lifecycle dos workloads;
* Start;
* Stop;
* Reboot;
* Delete;
* Provisionamento.

### Papel na arquitetura

```text
OpenVP
   │
   ├── VMs
   ├── Containers
   ├── Images
   ├── Templates
   ├── Snapshots
   └── Clones
```

---

# 3.4 OpenVCP Manager

**Nome completo:** OpenVCP Management and Orchestration
**Container:** `openvcp-manager`
**IP:** `10.124.0.13`

### Função

É o principal componente de backend e orquestração da plataforma.

O Manager funciona como o **Control Plane** do OpenVCP.

### Tecnologia

* Java;
* Spring Boot;
* Spring Data JPA;
* Hibernate;
* HikariCP;
* Flyway.

### Responsabilidades

* Regras de negócio;
* Orquestração;
* Autenticação;
* Autorização;
* RBAC;
* Persistência;
* Gerenciamento de tasks;
* Gerenciamento de events;
* Comunicação com PostgreSQL;
* Comunicação com OpenVDC;
* Comunicação com OpenVP;
* Comunicação com OpenVCP Agent;
* Coordenação das operações.

### Fluxo

```text
OpenVCP API
     │
     ▼
OpenVCP Manager
     │
     ├── OpenVCP
     ├── OpenVDC
     ├── OpenVP
     ├── PostgreSQL
     └── OpenVCP Agent
```

---

# 3.5 OpenVCP UI — User Interface

**Nome completo:** OpenVCP User Interface
**Container:** `openvcp-ui`
**IP:** `10.124.0.14`

### Função

Interface gráfica Web utilizada pelos administradores e usuários da plataforma.

### Tecnologia

* React;
* TypeScript.

### Responsabilidades

* Dashboard;
* Gerenciamento de VMs;
* Gerenciamento de containers;
* Hosts;
* Clusters;
* Storage;
* Networking;
* Projetos;
* Tenants;
* Usuários;
* Tasks;
* Events;
* Monitoramento;
* Configurações.

### Comunicação

A UI não acessa diretamente o Incus.

```text
Browser
   │
   ▼
OpenVCP UI
   │
   ▼
OpenVCP API
```

---

# 3.6 OpenVCP API

**Nome completo:** OpenVCP Application Programming Interface
**Container:** `openvcp-api`
**IP:** `10.124.0.15`

### Função

É a API REST oficial da plataforma.

Serve como interface de integração para todos os consumidores externos do OpenVCP.

### Consumidores

```text
                 ┌── OpenVCP UI
                 │
                 ├── ovc CLI
                 │
                 ├── Terraform
                 │
                 └── Automação externa
                          │
                          ▼
                    OpenVCP API
```

### Responsabilidades

* REST API;
* Recursos da plataforma;
* Autenticação;
* Autorização;
* Tasks;
* Events;
* Hosts;
* VMs;
* Containers;
* Storage;
* Networking;
* Projects;
* Tenants;
* Integrações.

A API deve ser considerada a **interface oficial de automação do OpenVCP**.

---

# 3.7 OpenVCP DB — Database

**Nome completo:** OpenVCP Database
**Container:** `openvcp-db`
**IP:** `10.124.0.16`

### Função

Banco de dados principal da plataforma.

### Tecnologia

**PostgreSQL**

### Responsabilidades

Armazenar o estado persistente do OpenVCP, incluindo:

* Usuários;
* Grupos;
* RBAC;
* Projects;
* Tenants;
* Hosts;
* Clusters;
* Recursos;
* Tasks;
* Events;
* Auditoria;
* Configurações;
* Metadata.

### Importante

O banco do OpenVCP é independente do banco interno utilizado pelo Incus.

```text
OpenVCP
    │
    ▼
OpenVCP PostgreSQL

OpenVCP
    │
    ▼
OpenVCP Agent
    │
    ▼
Incus
```

O OpenVCP não deve manipular diretamente o banco interno do Incus.

---

# 3.8 OpenVCP Terraform

**Nome:** OpenVCP Terraform Integration
**Container:** `openvcp-terraform`
**IP:** `10.124.0.17`

### Função

Integração do OpenVCP com Terraform.

Permite que infraestrutura seja criada e administrada de forma declarativa.

### Arquitetura

```text
Terraform
    │
    ▼
OpenVCP Terraform Provider
    │
    ▼
OpenVCP API
    │
    ▼
OpenVCP Manager
    │
    ▼
OpenVDC / OpenVP
```

### Responsabilidades

* Provider Terraform;
* Resources;
* Data Sources;
* State;
* Provisionamento;
* Atualização;
* Destruição de recursos.

O componente não precisa necessariamente manter um servidor HTTP próprio. Sua função principal é disponibilizar a integração Terraform com a API oficial.

---

# 3.9 OpenVCP Appliance

**Nome completo:** OpenVCP Appliance Management
**Container:** `openvcp-appliance`
**IP:** `10.124.0.18`

### Função

Responsável pelo ciclo de vida da própria plataforma OpenVCP.

### Responsabilidades

* Instalação;
* Bootstrap;
* Configuração;
* Validação do ambiente;
* Upgrade;
* Downgrade;
* Rollback;
* Recovery;
* Diagnóstico;
* Health Check;
* Validação de dependências;
* Verificação de versão.

### Fluxo

```text
INSTALL
   │
   ▼
BOOTSTRAP
   │
   ▼
CONFIGURE
   │
   ▼
VALIDATE
   │
   ▼
RUN
   │
   ├── UPGRADE
   ├── ROLLBACK
   └── RECOVERY
```

O Appliance administra a plataforma, e não os workloads dos clientes.

---

# 3.10 OpenVCP Observability

**Nome completo:** OpenVCP Observability Platform
**Container:** `openvcp-observability`
**IP:** `10.124.0.19`

### Função

Responsável pelo monitoramento e observabilidade da infraestrutura e dos componentes OpenVCP.

### Componentes

* Prometheus;
* Grafana;
* Métricas;
* Dashboards;
* Alertas;
* Health monitoring.

### Monitoramento

```text
OpenVCP
OpenVDC
OpenVP
Manager
API
Hosts
Incus
VMs
Containers
Storage
Network
       │
       ▼
  Prometheus
       │
       ▼
    Grafana
```

### Futuramente

A camada poderá incorporar:

* Logs;
* Tracing;
* Alertmanager;
* Capacity Planning;
* Performance Analytics;
* Correlation;
* SLO/SLI.

---

# 3.11 OpenVCP Docs

**Nome completo:** OpenVCP Documentation Platform
**Container:** `openvcp-docs`
**IP:** `10.124.0.20`

### Função

Portal oficial de documentação da plataforma.

### Conteúdo

* Instalação;
* Configuração;
* Administração;
* Arquitetura;
* API;
* CLI;
* Terraform;
* Networking;
* Storage;
* Incus;
* Segurança;
* Troubleshooting;
* Operações;
* Runbooks.

Também pode disponibilizar documentação técnica gerada a partir de:

* OpenAPI;
* Código;
* Configurações;
* Exemplos;
* Procedimentos operacionais.

---

# 4. Componentes executados diretamente no Host

Além dos containers, o OpenVCP possui componentes que devem executar diretamente no host Rocky Linux.

---

## 4.1 OpenVCP Agent

**Nome completo:** OpenVCP Host Agent
**Execução:** Host Rocky Linux
**Container:** Não

### Função

É o agente de infraestrutura responsável por conectar o Control Plane do OpenVCP ao host físico e ao Incus.

### Responsabilidades

* Inventário do host;
* CPU;
* Memória;
* Storage;
* Network;
* Health;
* Métricas;
* Eventos;
* Tasks;
* Integração com Incus;
* Operações autorizadas;
* Integração com o sistema operacional.

### Fluxo

```text
OpenVCP Manager
       │
       ▼
OpenVCP Agent
       │
       ▼
     Incus
       │
       ├── VMs
       └── Containers
```

O Agent deve permanecer no host porque precisa possuir acesso controlado aos recursos locais e ao daemon do Incus.

---

# 5. Incus

**Nome completo:** Incus Container and Virtual Machine Manager
**Execução:** Host Rocky Linux
**Container:** Não

### Função

É a camada de virtualização utilizada pelo OpenVCP.

O Incus fornece:

* Containers Linux;
* Máquinas virtuais;
* Networking;
* Storage;
* Images;
* Snapshots;
* Profiles;
* Lifecycle;
* Recursos de computação.

### Arquitetura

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
    ├── VM
    ├── Container
    └── Container
```

O OpenVCP não substitui o Incus. Ele fornece uma camada de **Cloud Management / Control Plane** sobre o Incus.

---

# 6. Resumo dos componentes

| Componente              | Nome completo                               |            IP | Função principal             |
| ----------------------- | ------------------------------------------- | ------------: | ---------------------------- |
| `openvcp`               | OpenVCP Core                                | `10.124.0.10` | Core da plataforma           |
| `openvdc`               | Open Virtual Datacenter                     | `10.124.0.11` | Datacenter e infraestrutura  |
| `openvp`                | Open Virtual Platform                       | `10.124.0.12` | Workloads                    |
| `openvcp-manager`       | OpenVCP Management and Orchestration        | `10.124.0.13` | Control Plane / Orquestração |
| `openvcp-ui`            | OpenVCP User Interface                      | `10.124.0.14` | Interface Web                |
| `openvcp-api`           | OpenVCP Application Programming Interface   | `10.124.0.15` | API REST                     |
| `openvcp-db`            | OpenVCP Database                            | `10.124.0.16` | PostgreSQL                   |
| `openvcp-terraform`     | OpenVCP Terraform Integration               | `10.124.0.17` | Terraform                    |
| `openvcp-appliance`     | OpenVCP Appliance Management                | `10.124.0.18` | Instalação e ciclo de vida   |
| `openvcp-observability` | OpenVCP Observability Platform              | `10.124.0.19` | Monitoramento                |
| `openvcp-docs`          | OpenVCP Documentation Platform              | `10.124.0.20` | Documentação                 |
| **OpenVCP Agent**       | OpenVCP Host Agent                          |          Host | Integração host/Incus        |
| **Incus**               | Incus Container and Virtual Machine Manager |          Host | Virtualização                |

---

# 7. Fluxo operacional

Uma operação típica de criação de uma VM segue o fluxo:

```text
Usuário
   │
   ▼
OpenVCP UI
   │
   ▼
OpenVCP API
   │
   ▼
OpenVCP Manager
   │
   ├── valida autorização
   ├── valida quota
   ├── consulta OpenVDC
   ├── consulta OpenVP
   ├── registra Task
   └── solicita operação ao Agent
             │
             ▼
       OpenVCP Agent
             │
             ▼
           Incus
             │
             ▼
          Nova VM
```

O resultado da operação retorna pelo caminho inverso:

```text
Incus
  │
  ▼
OpenVCP Agent
  │
  ▼
OpenVCP Manager
  │
  ├── atualiza estado
  ├── registra evento
  └── atualiza Task
  │
  ▼
OpenVCP API
  │
  ▼
OpenVCP UI
```

---

# 8. Princípio de separação

A arquitetura deve preservar a seguinte separação:

```text
UI
 │
 ▼
API
 │
 ▼
MANAGER
 │
 ├── Core
 ├── Datacenter
 ├── Workloads
 └── Database
 │
 ▼
AGENT
 │
 ▼
INCUS
 │
 ▼
WORKLOADS
```

Nenhum componente de frontend deve acessar diretamente o Incus.

Nenhuma automação externa deve depender diretamente do Incus.

O **OpenVCP API** é a interface oficial para automação, enquanto o **OpenVCP Manager** é responsável pela orquestração e pelas regras de negócio.

---

# 9. Modelo conceitual

O OpenVCP pode ser entendido em cinco grandes camadas:

```text
┌─────────────────────────────────────────┐
│              EXPERIENCE                 │
│        UI / CLI / Terraform             │
├─────────────────────────────────────────┤
│                 API                     │
│             OpenVCP API                 │
├─────────────────────────────────────────┤
│             CONTROL PLANE               │
│            OpenVCP Manager              │
├─────────────────────────────────────────┤
│            DOMAIN SERVICES              │
│     OpenVCP / OpenVDC / OpenVP          │
├─────────────────────────────────────────┤
│          INFRASTRUCTURE PLANE           │
│       Agent / Incus / Host / Storage    │
└─────────────────────────────────────────┘
```

Os componentes de **Appliance**, **Observability**, **Database** e **Documentation** fornecem serviços transversais à plataforma.

---

# 10. Objetivo arquitetural

A divisão dos componentes permite que o OpenVCP evolua de um ambiente de host único para uma plataforma de infraestrutura distribuída.

### Fase 1

```text
1 Host Rocky Linux
       │
       └── Incus
             │
             ├── OpenVCP Services
             ├── VMs
             └── Containers
```

### Fase futura

```text
                 OpenVCP Control Plane
                         │
          ┌──────────────┼──────────────┐
          │              │              │
        Host 01        Host 02        Host 03
          │              │              │
        Incus           Incus           Incus
          │              │              │
       Workloads      Workloads      Workloads
```

Dessa forma, a arquitetura atual mantém uma separação clara entre **gerenciamento, orquestração, infraestrutura e workloads**, permitindo a evolução posterior para clusters, múltiplos hosts, storage distribuído, networking avançado, alta disponibilidade e demais recursos de uma plataforma de computação em nuvem.
