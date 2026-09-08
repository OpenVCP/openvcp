# OPENVP
Sim. No padrão que você está definindo agora, o OpenVP representa o Host Linux de computação.

Eu estruturaria assim:
OpenVCP
│
├── OpenVDC
│   └── Datacenter / Cluster / Hosts
│
├── OpenVP
│   └── Compute Host
│       └── Rocky Linux
│           ├── LXC puro
│           ├── KVM/VM
│           ├── OpenVCP Agent
│           ├── Storage
│           └── Network
│
├── OpenVCP Manager
│   └── Control Plane
│
└── OpenVCP Observability
    └── Monitoramento
- o container openvp não deve existir, o openVP é o HOST LINUX!
| Nome                      | O que é                                                   |
| ------------------------- | --------------------------------------------------------- |
| **OpenVDC**               | Organização da infraestrutura: Datacenter, Cluster, Hosts |
| **OpenVP**                | **Host de computação Linux**                              |
| **OpenVCP Manager**       | Control Plane / gerenciamento                             |
| **OpenVCP Agent**         | Agente instalado em cada OpenVP                           |
| **LXC**                   | Tecnologia para containers                                |
| **KVM**                   | Tecnologia para VMs                                       |
| **OpenVCP UI**            | Interface                                                 |
| **OpenVCP API**           | API oficial                                               |
| **OpenVCP Observability** | Monitoramento                                             |

