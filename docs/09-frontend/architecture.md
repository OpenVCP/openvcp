# OpenVCP — Arquitetura Definitiva (update4-0.md)

> Padrão definitivo da stack OpenVCP. Documento vivo que orienta o
> desenvolvimento de todas as camadas.

## Visão geral

```
OpenVCP
├── OpenVDC
│   └── Datacenter / Cluster / Hosts   (organização lógica da infraestrutura)
├── OpenVP
│   └── Compute Host  (Rocky Linux)
│       ├── LXC puro
│       ├── KVM/VM
│       ├── OpenVCP Agent
│       ├── Storage
│       └── Network
├── OpenVCP Manager
│   └── Control Plane
└── OpenVCP Observability
    └── Monitoramento
```

## Componentes

| Nome                   | O que é                                                  | Local |
|------------------------|----------------------------------------------------------|-------|
| **OpenVDC**            | Organização da infraestrutura (Datacenter, Cluster, Hosts) | Lógico |
| **OpenVP**             | **Host de computação Linux (Rocky Linux)**               | **HOST** (não é container) |
| **OpenVCP Manager**    | Control Plane / gerenciamento                            | **HOST** (serviço systemd) |
| **OpenVCP Agent**      | Agente instalado em cada OpenVP (envia métricas)         | **HOST** (serviço systemd) |
| **OpenVCP API**        | API oficial                                              | **LXC** |
| **OpenVCP DB**         | Banco de dados                                           | **LXC** |
| **OpenVCP UI**         | Interface                                                | **LXC** |
| **OpenVCP Observability** | Monitoramento (recebe métricas do Agent)               | **LXC** |
| **LXC**                | Tecnologia para containers                               | — |
| **KVM**                | Tecnologia para VMs                                      | — |

## Regras

- **OpenVP é o HOST Linux** — não existe container `openvp`.
- **OpenVDC é lógico** — não existe container `openvdc`.
- Apenas **4 serviços permanecem como LXC**: `openvcp-api`, `openvcp-db`,
  `openvcp-observability`, `openvcp-ui`.
- **OpenVCP Manager** e **OpenVCP Agent** rodam como serviços no **host**.
- Workloads e VDCs são lógicos e usam o LXC (padrão definitivo).
- Frontend consome exclusivamente a **API do OpenVCP Manager** (`/api/v1`).

## Fluxo atual (verificado)

- UI (`https://10.105.0.205`) → `openvcp-ui` (LXC) → `openvcp-api` (LXC, proxy)
  → `openvcp-manager` (**host**, 10.124.0.1:8081) → Incus + `openvcp-db` (LXC).
- `openvcp-agent` (**host**) → `openvcp-observability` (LXC) → manager → UI.
