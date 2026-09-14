# camada de storage
Cada Host OpenVCP
│
├── Rocky Linux 10.2
│
├── Incus
│
├── ZFS local
│   └── openvcp-zfs
│       ├── LXCs de gerenciamento
│       ├── VMs de gerenciamento
│       ├── imagens
│       ├── snapshots
│       └── dados locais
│
└── Ceph
    └── openvcp-ceph
        ├── VMs de workload
        ├── LXCs de workload
        ├── volumes
        └── dados distribuídos
Porém: openvcp-ceph não seria um storage local de cada host

O ideal é pensar assim:
                 OpenVCP Cluster
                       │
        ┌──────────────┼──────────────┐
        │              │              │
   Rocky 10.2      Rocky 10.2      Rocky 10.2
   Host 01         Host 02         Host 03
        │              │              │
      Incus          Incus          Incus
        │              │              │
   openvcp-zfs    openvcp-zfs    openvcp-zfs
        │              │              │
        └──────────────┼──────────────┘
                       │
                  openvcp-ceph
                       │
              ┌────────┴────────┐
              │                 │
           Ceph RBD          CephFS

Ou seja:

openvcp-zfs

Storage local de cada host.
Cada host possui seu próprio pool.
Excelente para os componentes locais do OpenVCP.
Não depende da rede/Ceph.
Pode armazenar o próprio sistema de gerenciamento.

openvcp-ceph

Storage distribuído.
Não é "um Ceph por host".
É um cluster Ceph compartilhado pelos hosts Incus.
Pode fornecer RBD para discos de VMs/LXCs.
Permite que workloads sejam executados em diferentes hosts sem depender de storage local.
Eu estruturaria o OpenVCP assim
OpenVCP Storage
│
├── Local Storage
│   └── openvcp-zfs
│       └── gerenciamento
│
├── Shared Storage
│   └── openvcp-ceph
│       └── workloads
│
└── Futuro
    ├── openvcp-nfs
    ├── openvcp-iscsi
    └── outros

E no OpenVCP Manager, o storage deve ser uma abstração:

StoragePool
│
├── name
├── type
├── driver
├── scope
├── capacity
├── used
├── available
└── status

Exemplo:

openvcp-zfs
type: ZFS
scope: HOST
host: openvcp-node-01

openvcp-ceph
type: CEPH
scope: CLUSTER
cluster: openvcp-cluster-01

Isso é importante porque posteriormente o usuário poderá selecionar:

Criar VM
│
├── Storage
│   ├── openvcp-zfs
│   └── openvcp-ceph
│
└── Network
    ├── bridge
    ├── VLAN
    └── VXLAN
Eu criaria um OpenVCP Network
OpenVCP Network
│
├── Network
│   ├── ID
│   ├── Name
│   ├── Type
│   ├── Scope
│   └── Status
│
├── Subnet
│   ├── CIDR
│   ├── Gateway
│   ├── DHCP
│   └── DNS
│
├── VLAN
│   ├── VLAN ID
│   └── Parent Interface
│
├── Interface
│   ├── Physical NIC
│   ├── Bridge
│   ├── Bond
│   └── VLAN
│
├── IPAM
│   ├── Networks
│   ├── Addresses
│   └── Allocations
│
└── Security
    ├── Security Groups
    └── Rules
Exemplo

O usuário vê no OpenVCP:

Networks

NAME             TYPE       CIDR
------------------------------------------------
management       VLAN       10.10.0.0/24
tenant-prod      VLAN       10.20.0.0/24
tenant-dev       VLAN       10.30.0.0/24
overlay-prod     VXLAN      10.40.0.0/24

Mas por baixo:

OpenVCP
   │
   ▼
Network Service
   │
   ▼
Incus
   │
   ├── incusbr0
   ├── br-mgmt
   ├── br-vlan200
   └── vxlan1000
E no cluster?

Aqui fica ainda mais interessante.

                 OpenVCP Cluster
                       │
              OpenVCP Network
                       │
          ┌────────────┼────────────┐
          │            │            │
       Host01        Host02       Host03
          │            │            │
        Incus         Incus        Incus
          │            │            │
       Linux Net     Linux Net    Linux Net
          │            │            │
          └────────────┼────────────┘
                       │
                    VXLAN
                       │
                 Network Fabric

Assim, futuramente você consegue implementar:

L2
├── Linux Bridge
├── VLAN
└── VXLAN

L3
├── IPv4
├── IPv6
├── Routing
└── IPAM

Services
├── DHCP
├── DNS
└── NAT

Security
├── Security Groups
├── ACL
└── Firewall

Advanced
├── Floating IP
├── Load Balancer
├── SDN
└── BGP
Para a Fase 1

Eu não implementaria tudo isso agora.

Começaria com:

OpenVCP Network v1
│
├── Physical NIC discovery
├── Linux Bridge
├── Incus Network
├── VLAN
├── IPv4
├── IPv6
├── DHCP
├── IPAM básico
└── Network attachment

E deixaria a arquitetura preparada para:

Phase 2
├── VXLAN
├── Overlay
├── Security Groups
└── Advanced IPAM

Phase 3
├── Distributed Network
├── BGP
├── EVPN
├── Load Balancer
└── SDN

