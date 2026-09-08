# NOVAS FUNCIONALIDADES DO OPENVCP-MANAGER!
- BACKUPS!
-------------------------------------------
# OpenVCP Manager
       │
       ▼
 Backup Service
       │
       ├── cria snapshot/estado consistente
       ├── solicita dados ao Incus
       ├── gera backup
       ├── comprime
       ├── criptografa
       ├── calcula checksum
       ├── envia repository
       └── registra catálogo no PostgreSQL
# PostgreSQL

O openvcp-db armazenaria metadados, não necessariamente os dados do backup:

backup_jobs
backup_runs
backup_repositories
backup_objects
backup_files
backup_retention
backup_schedules
backup_restore_tasks

# O arquivo pesado ficaria fora:

                    PostgreSQL
                        │
                   metadados
                        │
                        ▼
VM/LXC ──► Backup Engine ──► NFS/S3/Ceph
                         │
                         └── backup data

------------------------------------
# NO FUTURO: Minha recomendação definitiva
| Componente                | Backup                              |
| ------------------------- | ----------------------------------- |
| `openvcp`                 | ❌ não                               |
| `openvdc`                 | ❌ não                               |
| `openvp`                  | ✅ expõe funcionalidade              |
| `openvcp-manager`         | ✅ **implementa/orquestra**          |
| `openvcp-api`             | ✅ endpoints REST                    |
| `openvcp-ui`              | ✅ interface                         |
| `openvcp-db`              | ✅ catálogo/metadados                |
| OpenVCP Agent             | ✅ execução no host                  |
| Incus                     | ✅ fornece mecanismos de baixo nível |
| Novo LXC `openvcp-backup` | ❌ **não inicialmente**              |
| NFS/S3/Ceph               | ✅ repositórios de backup            |
- CRIAR: openvcp-nfs (que será o storage do host openvcp! e o openvcp-ceph que será o storage distribuído para outros hosts linux com o OPENVCP!

