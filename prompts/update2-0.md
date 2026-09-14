# SOBRE O FRONTEND DO OPENVCP-UI
-------------------------------------------
- DEVE SER DESENVOLVIDO TODOS OS MODULOS DO FRONTEND!
- DE TODAS AS CAMADAS!
- PARA QUE NÃO TENHAMOS MAIS O SEGUINTE: 
Not available
The /instances endpoint is not implemented yet (NOT_IMPLEMENTED).
- OU ENTÃO O SEGUINTE:
Not available
The /hosts endpoint is not implemented yet (NOT_IMPLEMENTED). Data will appear here once the API exists.
-------------------------------------------
- ATUALMENTE O FRONTEND CONSOME DIRETAMENTE A API DO INCUS, MAS O CORRETO É CONSUMIR A API DO OPENVCP-MANAGER!
- TRABALHE COMPLETAMENTE PARA ISSO! SEM REMOVER NENHUMA DAS FUNCIONALIDADES!
- O LXC PURO FOI INSTALADO, ANALISE A POSSSIBILIDADE DE USAR ELE! CASO SEJA NECESSÁRIO PARA GERENCIAR O LXC PURO O OPENVCP-MANAGER NAO SER UM LXC MAS SIM UM SERVIÇO NO PROPRIO HOSTO LINUX EXPONDO APENAS PARA A REDE DOS LXC CONTAINERS A API, ANALISE A VIABILIDADE!
- O FRONTEND ESTÁ ÓTIMO, DEVE SER COTNINUADO NESSE MESMO PADRÃO DE BRANDING, E ROBUSTES!
- todos os modulos do frontend que possuem: Not available
The /hosts endpoint is not implemented yet (NOT_IMPLEMENTED). Data will appear here once the API exists.
- deve ser completamente implementado! cada host LINUX ( será o openvp (ou seja o openvp será um host ROCKY LINUX com TUI completa própria e padronizada!)
- os serviços porém serão todos dentro do HOST! já os workloads e vdcs serão lógicos, e usaram o lxc esse é o padrão definitivo!
-------------------------------------------
# O que fica no HOST
| Componente        | Local    |
| ----------------- | -------- |
| Linux / Rocky     | **HOST** |
| LXC puro          | **HOST** |
| OpenVCP Agent     | **HOST** |
| OpenVCP Manager   | **HOST** |
| OpenVCP API       | **HOST** |
| OpenVCP Appliance | **HOST** |
| OpenVCP TUI       | **HOST** |
| `ovc` CLI         | **HOST** |
| ZFS               | **HOST** |
| NFS client/mount  | **HOST** |
| Ceph client       | **HOST** |
| Network/bridge    | **HOST** |
| Firewall          | **HOST** |
| systemd           | **HOST** |

# O que fica em LXC
LXC
├── openvcp-ui
├── openvcp-db
├── openvcp-docs
├── openvcp-observability
└── outros serviços auxiliares

# E os workloads?
- Aqui fica a grande vantagem do seu modelo.
                 OPENVCP
                    │
             OpenVCP Manager
                    │
             OpenVCP Agent
                    │
              LXC puro / KVM
               /           \
              /             \
       Container             VM
       workload              workload
- exemplo:
HOST openvcp-01
│
├── LXC workload-001
├── LXC workload-002
├── LXC workload-003
│
├── VM workload-004
└── VM workload-005
