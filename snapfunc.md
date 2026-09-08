# FUNCIONALIDADES PARA OS SNAPSHOTS NO ACTIONS (CONTAINERS)
| Funcionalidade                  | Incus                                          |
| ------------------------------- | ---------------------------------------------- |
| Criar snapshot                  | ✅                                              |
| Listar snapshots                | ✅                                              |
| Restaurar snapshot              | ✅                                              |
| Apagar snapshot                 | ✅                                              |
| Renomear snapshot               | ✅                                              |
| Snapshot manual                 | ✅                                              |
| Snapshot automático             | ✅                                              |
| Agendamento                     | ✅                                              |
| Expiração automática            | ✅                                              |
| Snapshot de container           | ✅                                              |
| Snapshot de VM                  | ✅                                              |
| Snapshot recursivo              | ✅                                              |
| Exportar snapshot               | ✅                                              |
| Copiar snapshot para outro host | ✅                                              |
| ZFS snapshots                   | ✅                                              |
| LVM snapshots                   | ✅                                              |
| Ceph snapshots                  | ✅                                              |
| Snapshots incrementais          | Dependente do storage/operação                 |
| Replicação                      | Via mecanismos de cópia/transferência do Incus |
Você pode ter uma política conceitual como:

openvcp-ui
 ├── snap-2026-09-05-1200
 ├── snap-2026-09-04-1200
 ├── snap-2026-09-03-1200
 └── snap-2026-09-02-1200

Com retenção, por exemplo:

Diário
└── manter 7

Semanal
└── manter 4

Mensal
└── manter 12
- SE FOR POSSÍVEL:
OpenVCP
│
├── OpenVDC
│   └── Hosts / Storage
│
└── OpenVP
    ├── VM
    ├── Container
    ├── Snapshot
    ├── Clone
    ├── Template
    ├── Image
    └── Lifecycle
             │
             ▼
           Incus
             │
       ┌─────┴─────┐
       │           │
      ZFS         Ceph
       │           │
   snapshots   snapshots

Isso combina bem com sua arquitetura: OpenVCP não implementa o mecanismo físico do snapshot. Ele controla a operação e mantém os metadados no PostgreSQL, enquanto o Incus executa o snapshot no storage.

API do OpenVCP

Você poderia expor:

POST   /api/v1/instances/{id}/snapshots
GET    /api/v1/instances/{id}/snapshots
GET    /api/v1/instances/{id}/snapshots/{snapshotId}
POST   /api/v1/instances/{id}/snapshots/{snapshotId}/restore
DELETE /api/v1/instances/{id}/snapshots/{snapshotId}

E no banco:

snapshot
├── id
├── instance_id
├── name
├── description
├── created_at
├── expires_at
├── status
├── storage_pool
└── incus_snapshot_name
