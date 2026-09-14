OpenVP = representação do Host/Compute Node
OpenVCP Agent = agente privilegiado que controla tecnicamente o Rocky Linux
OpenVCP Manager = cérebro/orquestrador central da plataforma
# Arquitetura
                         OPENVCP MANAGER
                              │
                    Control Plane / Orchestrator
                              │
              ┌───────────────┼────────────────┐
              │               │                │
              ▼               ▼                ▼
           OpenVDC          OpenVP           Storage
        infraestrutura      compute        ZFS/NFS/Ceph
                              │
                              ▼
                       OPENVCP AGENT
                              │
                    ┌─────────┼─────────┐
                    │         │         │
                    ▼         ▼         ▼
                  Linux      LXC       KVM
                  Rocky
                    │
          ┌─────────┼──────────────┐
          ▼         ▼              ▼
       Network   Storage        Services
       ens192    ZFS/NFS/Ceph   systemd
       ens224
       bridges

- o OpenVCP Agent executa tudo no HOST LINUX! (ROCKY LINUX 10.2) completamente podendo controlar qualquer coisa nele! usando tudo!	
