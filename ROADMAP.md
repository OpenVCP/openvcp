# OpenVCP Roadmap

Este é o roadmap canônico do ecossistema OpenVCP. Funcionalidades só devem
mudar para `Concluído` quando houver código, contrato, teste e evidência de
execução real. Planejamento não é prova de implementação.

## Princípios de arquitetura

- OpenVCP é a plataforma de virtualização e HCI: KVM/QEMU, LXC nativo, SDS,
  SDN local, agentes e appliances Alpine Linux.
- OpenVNP (Open Virtual Network Platform) é a camada SDN nativa e obrigatória
  do ecossistema OpenVCP, responsável por políticas, redes distribuídas e
  edge networking.
- O OpenVCP deve carregar a capacidade SDN nativa do OpenVNP no próprio
  appliance; o appliance externo OpenVNP será uma forma adicional de
  gerenciamento, não uma dependência para o dataplane local.
- OpenCCP é responsável por Cloud Computing, organizações, multi-tenancy,
  VDCs e quotas comerciais.
- OVC é a única CLI oficial; não será criada uma CLI independente para
  OpenVNP.
- Incus é legado de transição e não pode ser dependência da nova camada de
  rede ou dos runtimes nativos.
- Dados de produção devem ser reais; recursos ausentes devem responder
  `NOT_IMPLEMENTED` ou `UNAVAILABLE`.

## Estado atual

- [x] Engine Rust para inventário e ciclo de vida inicial de VMs.
- [x] Runtime LXC nativo via liblxc, com operações controladas.
- [x] Control Plane Go com autenticação, RBAC, auditoria e contratos REST.
- [x] API nativa de volumes directory, incluindo expansão segura.
- [x] Compatibilidade parcial de `/api/v1/instances` com VMs e containers.
- [ ] Paridade completa das mutações do `InstanceController`.
- [ ] VLAN, NAT, DHCP, DNS e IPAM nativos completos.
- [ ] Drivers SDS e SDN distribuídos, incluindo a camada nativa OpenVNP.
- [ ] Validação de cluster real nos nós Alpine.

## Fases do OpenVCP

### Fase 0  -  Auditoria e contratos

- [x] Inventário do Java, Incus, API, frontend e dependências.
- [x] Diagnóstico inicial do host Proxmox e das VMs de laboratório.
- [x] Contratos OpenAPI e matriz de migração.
- [ ] Contratos restantes de auth, hosts, clusters, templates e storage pools.

### Fase 1  -  Fundação Alpine

- [ ] Build reproduzível para Alpine x86_64, musl, OpenRC e APK.
- [ ] Pacotes de desenvolvimento liblxc, QEMU/KVM, nftables e iproute2.
- [ ] Serviços OpenRC para Manager, Engine e Agent.
- [ ] Testes de boot, namespaces, cgroups v2 e `/dev/kvm`.

### Fase 2  -  Control Plane Go

- [x] API modular, autenticação JWT, RBAC, auditoria e PostgreSQL.
- [x] Inventário nativo de hosts, workloads, rede, storage e observabilidade.
- [ ] Scheduler e reconciler com estado persistente e idempotência.
- [ ] mTLS, matrícula de nodes e reconciliação de capacidades.

### Fase 3  -  Engine Rust

- [x] VMM QEMU/KVM, QMP, snapshots offline, clone e console serial.
- [x] LXC nativo com perfil não privilegiado e execução allowlistada.
- [x] Directory Storage com proteção de ownership e expansão segura.
- [ ] LXC rootfs/imagens, clone, snapshot e restore nativos completos.
- [ ] Drivers LVM-thin, NFS, ZFS e Ceph RBD com capacidades verificadas.
- [ ] Veth, TAP, namespaces, VLAN e bridge por workload.

### Fase 4  -  Rede nativa OpenVCP

- [x] Inventário de interfaces, bridges, rotas, mounts e firewall nftables.
- [ ] VLAN 802.1Q e associação segura a workloads.
- [ ] NAT local, DHCP, DNS e IPAM local.
- [ ] Persistência, reconciliação e rollback de mudanças de rede.

### Fase 5  -  Cluster de desenvolvimento

- [ ] Bootstrap de OPEN, OPEN-01 e OPEN-02 com Alpine.
- [ ] Registro seguro, heartbeat, inventário e estados ONLINE/OFFLINE/
  DEGRADED/MAINTENANCE.
- [ ] Scheduler selecionar compute node com reservas persistentes.
- [ ] Criar LXC e VM reais nos compute nodes e coletar métricas reais.
- [ ] Não anunciar HA enquanto existir apenas um Manager.

## OpenVNP  -  camada SDN nativa do OpenVCP

O conteúdo de `pt/openvnp.md` define o OpenVNP como produto do ecossistema e
camada SDN nativa do OpenVCP, com código e identidade próprios, sem duplicar
o domínio de computação, storage ou multi-tenancy.

### OpenVNP v0.1  -  Foundation

- [ ] Repositório `OpenVCP/openvnp` auditado e contratos congelados.
- [ ] Módulos compartilhados integrados ao appliance OpenVCP desde a primeira
  entrega funcional de rede.
- [ ] Network Engine Rust modular e control plane Go modular.
- [ ] Inventário real de interfaces, bridges, VLANs e namespaces.
- [ ] API REST/OpenAPI, mTLS, RBAC, auditoria e modo `standalone`.
- [ ] Integração inicial com OVC usando o namespace `ovc net`.

### OpenVNP v0.2  -  Native Networking

- [ ] Linux Bridge, VLAN, veth, TAP e IPAM local.
- [ ] Firewall local nftables, NAT e políticas deny-by-default.
- [ ] Associação de redes com VMs e containers OpenVCP.
- [ ] Persistência, reconciliação, rollback e testes em namespaces Linux.

### OpenVNP v0.3  -  Distributed SDN

- [ ] Open vSwitch e OVSDB.
- [ ] OVN Northbound/Southbound/Northd/Controller.
- [ ] Geneve e VXLAN conforme capacidade comprovada.
- [ ] Logical switches, routers, DHCP, DNS, ACLs e isolamento distribuído.
- [ ] Migração de workload com validação de conectividade.

### OpenVNP v0.4  -  Appliance

- [ ] Appliance Alpine OpenVNP com OpenRC, APK e identidade Mineral Iris.
- [ ] Network Manager, SDN Controller, matrícula de hosts e API central.
- [ ] Modos `standalone`, `integrated` e `external`.
- [ ] Transferência controlada de autoridade e prevenção de split-brain.

### OpenVNP v0.5+  -  Segurança, edge e cloud networking

- [ ] Distributed Firewall, Security Groups e microsegmentação.
- [ ] BGP, EVPN, VRF, ECMP, NAT, VPN/IPsec/WireGuard e gateways.
- [ ] Load Balancer, QoS, floating IP e integração com redes físicas.
- [ ] Integração OpenCCP para redes por organização, VDC, quotas e gateways.
- [ ] Alta disponibilidade somente após testes de quorum, failover e rollback.

## Integrações do ecossistema

- [ ] OpenCCP consumir contratos OpenVNP sem duplicar multi-tenancy.
- [ ] `ovc net` reconhecer o perfil OpenVNP via identidade do appliance e
  expor somente comandos realmente implementados.
- [ ] Provider Terraform reutilizar contratos canônicos; não criar provider
  OpenVNP separado sem decisão arquitetural.
- [ ] OpenVCP Observability receber métricas, logs, traces e fluxos de rede.
- [ ] OpenVCP Backup proteger configuração de control planes, redes e políticas.

## QA e release

- [ ] Go: `gofmt`, `go vet`, `go test`, `go test -race`, `govulncheck`.
- [ ] Rust: `cargo fmt`, `cargo clippy`, `cargo test`, `cargo audit`.
- [ ] Contratos OpenAPI, integração PostgreSQL e testes E2E.
- [ ] Testes Alpine, OpenRC, namespaces, isolamento e conectividade real.
- [ ] SBOM, secret scanning, vulnerabilidade, checksums e assinatura.
- [ ] Releases reproduzíveis e rollback documentado.

## Critério de conclusão do MVP OpenVCP

O MVP exige Control Plane no OPEN, dois compute nodes Alpine registrados,
criação de LXC sem Incus, criação de VM KVM/QEMU, scheduler, métricas reais,
auditoria persistente, identidade Mineral Iris e documentação reproduzível.

OpenVNP é requisito para o MVP de rede do OpenVCP. O appliance externo não é
obrigatório para o modo local, mas a camada SDN nativa deve estar presente e
testada no OpenVCP. A integração será considerada concluída quando os testes
demonstrarem isolamento, reconciliação, rollback e conectividade real.

## Fonte incorporada

Este roadmap incorpora as diretrizes de `pt/openvnp.md` e deve ser revisado
junto com `docs/v2/java-migration.md`, `docs/v2/progresso.md` e o roadmap
histórico em `docs/18-roadmap/roadmap.md`.
