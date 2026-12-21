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
- [x] Remoção dos módulos Maven e dos artefatos Spring do código rastreado.
- [x] Pipeline nativa fixa a revisão do OVSH e monta rootfs Alpine com Go e Rust.
- [ ] Ciclo completo kernel, initramfs, UEFI, dois boots persistentes e HTTPS.

## Fases do OpenVCP

### Fase 0  -  Auditoria e contratos

- [x] Inventário do Java, Incus, API, frontend e dependências.
- [x] Diagnóstico inicial do host Proxmox e das VMs de laboratório.
- [x] Contratos OpenAPI e matriz de migração.
- [ ] Contratos restantes de auth, hosts, clusters, templates e storage pools.

### Fase 1  -  Fundação Alpine

- [ ] Build reproduzível para Alpine x86_64, musl, OpenRC e APK.
- [x] Validação offline da configuração do kernel `6.18.68-openvcp`.
- [ ] Compilação verificável do kernel, módulos, System.map e initramfs.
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

### OpenVNP frontend e console

Os documentos `pt/openvnp_ts_ui.md` e `pt/openvnp_ui.md` definem o contrato
visual e funcional da console OpenVNP. Eles não são evidência de implementação.

- [ ] Console React e TypeScript em modo strict, com Vite e build estático para
  execução no Alpine sem Node.js em runtime.
- [ ] Identidade Mineral Iris compartilhada com a família OpenVCP, usando a
  logo oficial de `frontend/openvcp-ui/public/logo_openvcp.png` e o nome
  OpenVNP.
- [ ] Tema dark de alta densidade com fundo `#1B2A32`, painel `#17242B`,
  superfície secundária `#21333B`, destaque `#4AAED9`, texto primário
  `#EAEDF0`, texto secundário `#ACBAC3` e texto terciário `#495865`.
- [ ] Application shell com topbar, cluster, escopo, modo `standalone`,
  `integrated` ou `external`, busca global, conectividade, notificações,
  idioma e sidebar com Overview, Topology, Fabric, Networking, Security, Edge,
  Monitoring, Operations e System.
- [ ] Telas de topologia, fabric, segmentos, roteadores, IPAM, DHCP, DNS, NAT,
  firewall distribuído, grupos, edge, VPN, load balancer e diagnóstico eBPF.
- [ ] Apache ECharts para gráficos técnicos e React Flow, ou equivalente, para
  topologia interativa. O frontend só pode desenhar relações e métricas
  fornecidas pelo backend.
- [ ] Estados explícitos `AVAILABLE`, `NOT_IMPLEMENTED`, `UNSUPPORTED`,
  `UNAVAILABLE`, `PERMISSION_DENIED`, `DEGRADED`, `UNKNOWN` e `STALE`.
- [ ] Remover dados de demonstração da produção. Fixtures devem ficar restritas
  a testes e protótipos identificados.
- [ ] Integração com autenticação nativa, RBAC, MFA, OIDC e LDAP/AD apenas
  quando suportados pelo backend real, sem credenciais fixas no frontend.
- [ ] Testes Vitest, React Testing Library e Playwright cobrindo login,
  navegação, estados de erro, autorização e dados reais da API.

### Nomenclatura oficial de imagens dos appliances

Conforme `pt/appliance.md`, os artefatos versionados seguem o padrão
`<produto>-<versão>-<arquitetura>-<tipo>.<formato>`. Para a versão inicial
`0.1.0`, os nomes oficiais são:

| Produto | ISO instalável | Appliance QCOW2 |
|---|---|---|
| OpenVCP OS | `openvcp-0.1.0-x86_64-installer.iso` | `openvcp-0.1.0-x86_64-appliance.qcow2` |
| OpenVMP | `openvmp-0.1.0-x86_64-installer.iso` | `openvmp-0.1.0-x86_64-appliance.qcow2` |
| OpenVNP | `openvnp-0.1.0-x86_64-installer.iso` | `openvnp-0.1.0-x86_64-appliance.qcow2` |
| OpenCCP | `openccp-0.1.0-x86_64-installer.iso` | `openccp-0.1.0-x86_64-appliance.qcow2` |
| OpenDPP | `opendpp-0.1.0-x86_64-installer.iso` | `opendpp-0.1.0-x86_64-appliance.qcow2` |
| OpenVCP Observability | `openvcp-observability-0.1.0-x86_64-installer.iso` | `openvcp-observability-0.1.0-x86_64-appliance.qcow2` |

Os formatos adicionais permitidos são `.ova`, `.vhdx`, `.raw`, `.tar.zst` e
`.apk`, conforme a finalidade do produto. O artefato instalável atual é
`openvcp-0.1.0-x86_64-installer.iso`. Artefatos com nomes `lab` ou `test` não
são releases e devem ser removidos do storage de distribuição. A validação de
segundo boot, checksums e recuperação permanece obrigatória antes de uma
release estável.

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

## OpenVCP Crypto

O documento `pt/openvcp-crypto.md` define a camada criptográfica compartilhada
do ecossistema. Ele é um requisito arquitetural e não representa, por si só,
uma funcionalidade implementada.

- [ ] Criar o repositório `OpenVCP/openvcp-crypto` preservando a separação entre
  bibliotecas, políticas, provedores e integrações.
- [ ] Gerar um CBOM com algoritmos, versões, bibliotecas, certificados, chaves,
  usos e responsáveis por cada componente criptográfico.
- [ ] Definir uma API comum em Go e Rust para políticas, TLS, mTLS, PKI,
  assinaturas, armazenamento criptografado, segredos e diagnóstico.
- [ ] Implementar agilidade criptográfica sem algoritmos proprietários e sem
  depender de Java, JVM, Maven ou systemd.
- [ ] Validar AES-256-GCM, ChaCha20-Poly1305, SHA-256, SHA-384, SHA-512 e
  Argon2id conforme a finalidade e os limites de uso de cada chave.
- [ ] Preparar perfis compatível, híbrido e estrito para ML-KEM, ML-DSA e
  SLH-DSA somente quando houver provider auditável e interoperabilidade
  comprovada.
- [ ] Integrar as políticas aos serviços OpenVCP, OpenVMP, OpenVNP, OpenCCP,
  OpenDPP, OVC e OVSH sem duplicar armazenamento de credenciais.
- [ ] Proteger boot, firmware, kernel, initramfs, pacotes, imagens, manifests
  e artefatos de release com verificação de cadeia de confiança.
- [ ] Criar vetores de teste, testes negativos, interoperabilidade Go/Rust,
  rotação de chaves, revogação, recuperação e auditoria.
- [ ] Empacotar para Alpine Linux com musl e OpenRC, executar análise de
  dependências e publicar CBOM e SBOM junto dos artefatos.
- [ ] Não marcar a camada como concluída antes de evidências reproduzíveis de
  criptografia, verificação, falha controlada e recuperação autorizada.

## OpenVMP, gerenciamento centralizado e automação

OpenVMP será um serviço Go independente, inicialmente Embedded no OpenVCP OS.
Ele não será incluído como requisito do modo standalone e não criará uma
segunda console web, uma segunda autenticação ou um segundo estado de
workloads.

### OpenVMP Embedded

- [ ] Repositório `OpenVCP/openvmp` auditado e contratos REST/gRPC definidos.
- [ ] Serviço Go com OpenRC, usuário próprio e estado em `/var/lib/openvmp`.
- [ ] Ativação idempotente somente durante `create cluster`.
- [ ] Registro da identidade do cluster sem recriação após reboot.
- [ ] Integração com Manager, Agent, Scheduler, OVC e OVSH.
- [ ] Readiness, auditoria, mTLS e recuperação de ativação.

### OpenVMP Task Scheduler

- [ ] Tarefas persistentes em PostgreSQL.
- [ ] Execução única, recorrente, cron, timezone, retry, timeout e cancelamento.
- [ ] Leases, fencing, idempotency keys e recuperação após reinício.
- [ ] Estados PENDING, SCHEDULED, RUNNING, COMPLETED, FAILED, CANCELLED,
  PAUSED, RETRYING e EXPIRED.
- [ ] Histórico, auditoria, notificações e integração com a console existente.

### OpenVMP Certificate Manager

- [ ] Inventário de certificados e expiração.
- [ ] CA interna, mTLS, SAN, trust bundles e handshake real.
- [ ] Renovação escalonada, rotação de identidade e reload de serviços.
- [ ] Integração futura com ACME, step-ca e Vault PKI.
- [ ] Nunca desabilitar validação TLS para contornar renovação.

### OpenVMP Snapshot Manager

- [ ] Políticas de snapshot para VM e container delegadas aos drivers oficiais.
- [ ] Agendamento, TTL, retenção, tags, grupos e cluster.
- [ ] Verificação de capacidade, dependências, clones e snapshots protegidos.
- [ ] Quiescing somente quando o Guest Agent e o backend comprovarem suporte.
- [ ] Auditoria e integração futura com OpenDPP, sem confundir snapshot com backup.

### OpenVMP Dedicated

- [ ] Avaliar appliance dedicado somente após estabilizar o modo Embedded.
- [ ] Reutilizar o mesmo core Go, sem fork funcional.
- [ ] Suportar múltiplos clusters e datacenters apenas após contratos de
  federação, identidade e isolamento serem testados.

## OpenCCP e diagnóstico nativo de hardware

As diretrizes de `pt/openccp2.md` entram como requisitos compartilhados da
plataforma. A console e a OVC devem usar a identidade Mineral Iris, com dados
reais e origem explícita. Informação SMBIOS não será tratada isoladamente como
prova de saúde física.

### Inventário físico

- [ ] Integrar `dmidecode` Alpine com argumentos estruturados e caminho
  absoluto.
- [ ] Combinar DMI com sysfs, PCI, hwmon, EDAC, Netlink e `/proc`.
- [ ] Implementar `ovc hw inventory`, `hw health` e `hw diagnose`.
- [ ] Implementar namespaces `ovc hw dmi`, `bios`, `firmware`, `system`,
  `motherboard`, `chassis`, `memory slots`, `memory ecc`, `pci` e `gpu`.
- [ ] Diferenciar hardware físico, virtual e informação indisponível.
- [ ] Proteger serial numbers e UUIDs por autorização.

### Storage e saúde de discos

- [ ] Incluir `smartmontools` no perfil Alpine do appliance.
- [ ] Avaliar `nvme-cli` conforme suporte real do ambiente.
- [ ] Usar `smartctl --json` com parser testado e interpretação de bitmask.
- [ ] Implementar `ovc st disk smart` e `ovc st nvme`.
- [ ] Self tests somente com autorização, janela operacional e auditoria.
- [ ] Não considerar disco virtual sem SMART como saudável automaticamente.

### eBPF observacional para OpenVNP

- [ ] Validar BPF, BTF, BPF JIT, cgroup BPF, XDP e TC no kernel final.
- [ ] Coletar fluxos, drops, retransmissões, conexões, latência e protocolos.
- [ ] Usar Go e `github.com/cilium/ebpf`, com C restrito aos programas BPF.
- [ ] Usar CO-RE, limites de mapas, controle de cardinalidade e encerramento
  seguro.
- [ ] Não coletar payload, credenciais ou dados privados.
- [ ] Não substituir programas XDP de outros serviços.
- [ ] Expor os comandos `ovc net ebpf`, `net flows`, `net drops` e `net diagnose`
  somente após carregamento real validado.

### Integração

- [ ] Agent Go realizar coleta contínua e normalização.
- [ ] OVC formatar table, JSON e YAML sem duplicar regras de negócio.
- [ ] OpenVMP consumir inventário sem criar uma segunda fonte de verdade.
- [ ] OpenVNP receber apenas métricas e eventos autorizados.
- [ ] OpenCCP aplicar isolamento por tenant antes de expor hardware.

## Ciclo vertical do appliance

- [x] Kernel configuration check com fontes e hashes pinados.
- [x] Boot do ISO existente em QEMU com GRUB e OpenRC observados.
- [ ] Regenerar ISO reproduzível: o arquivo local atual inicializa, mas o
  checksum fornecido não corresponde ao conteúdo e o artefato não é release.
- [ ] Build completo do kernel em ambiente com espaço persistente suficiente.
- [ ] Produção de `vmlinuz-openvcp`, módulos, `System.map` e `initramfs-openvcp`.
- [ ] Rootfs Alpine validado por checksum e ausência de Java/Maven.
- [ ] Boot QEMU automatizado com Manager, Agent, Engine, PostgreSQL e nginx.
- [ ] Instalação UEFI em imagem RAW e segundo boot com estado preservado.
- [ ] HTTPS acessível pelo IP configurado.
- [ ] Consoles OVSH e OVC validadas sem shell administrativa aberta.
- [ ] Publicação de ISO, RAW, kernel, initramfs, SBOM e checksums somente após
  todas as validações acima.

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

Este roadmap incorpora as diretrizes de `pt/openvnp.md`,
`pt/openvnp_ts_ui.md`, `pt/openvnp_ui.md` e `pt/appliance.md` e deve ser revisado
junto com `docs/v2/java-migration.md`, `docs/v2/progresso.md` e o roadmap
histórico em `docs/18-roadmap/roadmap.md`.
