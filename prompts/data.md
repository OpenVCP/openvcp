# ajuste na hierarquia de datacenter + clusters + zonas + hosts:
- deve ficar assim:
| Objeto         | Pertence a | Pode conter                       |
| -------------- | ---------- | --------------------------------- |
| **Datacenter** | OpenVCP    | Zones                             |
| **Zone**       | Datacenter | Clusters                          |
| **Cluster**    | Zone       | Hosts                             |
| **Host**       | Cluster    | Compute/Storage/Network/Workloads |
- master tudo que tem, apenas organizar de forma mais clara a HIERARQUIA VISUAL E ORGANIZACIONAL!
Essa parte do menu pode ser mantida exatamente como está.

Infrastructure
├── Datacenters
├── Zones
├── Clusters
├── Hosts
├── Storage
├── Networks
└── Services

A correção que eu faria não é no menu, mas nos relacionamentos internos:

Datacenter
└── Zone
    └── Cluster
        └── Host

Então:

Datacenters → mantém
Zones → mantém
Clusters → mantém
Hosts → mantém
Storage → mantém
Networks → mantém
Services → mantém

Só altere o formulário de Zone para não selecionar Hosts diretamente.

Zone → Cluster → Host.
