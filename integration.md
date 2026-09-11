# https://10.105.0.205/administration/integrations
- EM ADD INTEGRATION -> PBS -> DEVE SER CONSIDERAVELMENTE MELHORADO!
- ALGO ASSIM:
Add Integration

Name
[ PBS-TIO-01                              ]

Type
[ Proxmox Backup Server                v ]

Endpoint
[ https://pbs.example.com:8007           ]

Authentication

Username
[ openvcp@pbs ]

Password / API Token
[ *************************************** ]

[ Test Connection ]              [ Add Integration ]

Melhor ainda: separar Endpoint de Authentication

Para uma plataforma profissional, eu não colocaria apenas Name / Type / Endpoint. O formulário deveria ser:
Add Integration

Integration
────────────────────────────────────────

Name *
[ PBS-TIO-01 ]

Type *
[ Proxmox Backup Server ]

Endpoint *
[ https://pbs.example.com:8007 ]

Authentication
────────────────────────────────────────

Authentication Method *
[ API Token ]

Username *
[ openvcp@pbs ]

API Token *
[ ******************************** ]

[ Test Connection ]

                         [ Cancel ] [ Add Integration ]
E o cadastro ficaria conceitualmente:

Integrations
├── PBS-TIO-01
│   ├── Type: Proxmox Backup Server
│   ├── Endpoint: https://pbs.example.com:8007
│   ├── Authentication: API Token
│   └── Status: Connected



| Type                  | Endpoint               | Authentication      |
| --------------------- | ---------------------- | ------------------- |
| Proxmox Backup Server | `https://pbs:8007`     | API Token           |
| Proxmox VE            | `https://pve:8006`     | API Token           |
| S3                    | Endpoint S3            | Access Key / Secret |
| VMware vCenter        | `https://vcenter/sdk`  | Username / Password |
| SMTP                  | `smtp.example.com:587` | Username / Password |
| Cloudflare            | API endpoint           | API Token           |
| LDAP                  | `ldap://ldap:389`      | Bind credentials    |


