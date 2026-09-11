# NOS SERVICES: https://10.105.0.205/infrastructure/services
- TODOS DEVEM COMEÇAR PELO NOME: openvcp-
- todos os serviços devem no frontend ter exatamente esses nomes!
- NÃO DEVE TER! A SEGUINTE DESCRIÇÃO NO FRONTEND: systemd services of the OpenVCP platform (OVS, ZFS, NFS, Ceph, Manager, Agent)
- DEVE TER APENAS O SEGUINTE: systemd services of the OpenVCP platform (ABAIXO DO Services)
- no mesmo padrão deve seguir para cada um dos demais: Networks/, Storage, Zones, Clusters, Hosts, etc... descrição deve ser resumida!

- DEVEM SER:
# Services

Systemd services of the OpenVCP platform, including networking, storage, control plane, compute, routing, and firewall components.

| **Service**          | **Component**                   | **Status** | **Result** | **Boot** | **Actions** |
| -------------------- | ------------------------------- | ---------- | ---------- | -------- | ----------- |
| **openvcp-ovs**      | OpenVCP Open vSwitch (OVS)   | active     | success    | enabled  |             |
| **openvcp-zfs**      | OpenVCP ZFS Storage             | active     | success    | enabled  |             |
| **openvcp-nfs**      | OpenVCP NFS Storage             | active     | success    | enabled  |             |
| **openvcp-ceph**     | OpenVCP Ceph Storage            | active     | success    | enabled  |             |
| **openvcp-frr**      | OpenVCP Router)   | active     | success    | enabled  |             |
| **openvcp-nftables** | OpenVCP Firewall             | active     | success    | enabled  |             |
| **openvcp-manager**  | OpenVCP Manager | active     | success    | enabled  |             |
| **openvcp-agent**    | OpenVCP Agent         | active     | success    | enabled  |             |

