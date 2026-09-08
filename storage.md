# ARQUITETURA DE STORAGE NO OPENVCP!

ZFS: diretamente no HOST
NFS Client: diretamente no HOST
Ceph Client: diretamente no HOST
Ceph Cluster: infraestrutura própria, fora dos LXCs de workload
OpenVCP Agent: HOST e com acesso privilegiado
OpenVCP Manager: controla/orquestra tudo
Incus: não será a camada de storage do OpenVCP definitivo
------------------------------------------------------
                    ┌───────────────────────┐
                    │    OpenVCP Manager    │
                    │     Storage Service   │
                    └───────────┬───────────┘
                                │
                         OpenVCP Agent
                                │
       ┌────────────────────────┼────────────────────────┐
       │                        │                        │
       ▼                        ▼                        ▼
      ZFS                      NFS                     Ceph
       │                        │                        │
    LOCAL                    SHARED                 DISTRIBUTED
       │                        │                        │
       ▼                        ▼                        ▼
    HOST FS                NFS Server              Ceph Cluster
       │                        │                        │
       └────────────────────────┼────────────────────────┘
                                │
                         OpenVP / Rocky
                                │
                    ┌───────────┴───────────┐
                    │                       │
                   LXC                    KVM/VM
