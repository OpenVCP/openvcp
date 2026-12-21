# Checkpoint de 19/12/2026

## 2026-12-21: remoção segura de imagens locais

- O Engine Rust passou a remover imagens locais somente quando o diretório é
  seguro e nenhum manifest de VM faz referência à imagem.
- O Manager Go publica `DELETE /api/v1/images/{name}` com confirmação, RBAC e
  auditoria dupla. Upload, aliases e imagens remotas continuam pendentes.

## 2026-12-20: execução controlada nativa via liblxc

- O Engine Rust agora usa `attach_run_wait` da liblxc para executar somente
  diagnósticos pré-definidos (`hostname`, `id`, `uptime` e `ps`) em containers
  OpenVCP gerenciados. Não há shell, programa arbitrário ou argumentos vindos
  do cliente; `no_new_privs`, ambiente limpo e saída encaminhada pelo canal
  interno são aplicados no shim C.
- A feature `lxc` foi compilada contra headers e `liblxc.so` reais extraídos em
  SDK isolado para não modificar o Proxmox. Passaram `cargo test --all-features`
  (32 testes) e `cargo clippy --all-features -- -D warnings`.

- O Manager Go agora publica `POST /api/v1/containers/{name}/exec`, com
  confirmação, escopo administrativo e auditoria dupla. O endpoint aceita
  somente os quatro diagnósticos allowlistados e foi coberto por teste de
  contrato HTTP.

## 2026-12-20: expansão segura de volumes RAW

- O Directory Storage Rust passou a aceitar `volume resize` e só permite
  crescimento de arquivos RAW próprios, com ownership root, modo restrito,
  faixa de 16 MiB a 1 TiB e `fsync` após a expansão. Redução, snapshots e
  discos do sistema continuam recusados.
- O Manager Go publica `PUT /api/v1/storage-pools/{pool}/volumes/{name}` com
  confirmação, RBAC e auditoria dupla. A capacidade `resize` do driver
  directory agora é declarada explicitamente.

## 2026-12-21: inventário de workloads compatível

- O Manager Go passou a publicar `/api/v1/instances` e `/api/v1/instances/{name}`
  como aliases de compatibilidade, combinando dados reais do VMM Rust e do
  runtime liblxc, com filtro explícito `container` ou `virtual-machine`.
- Este lote é somente leitura: criação, atualização e demais mutações do
  `InstanceController.java` continuam pendentes de contratos nativos próprios.

- A criação compatível foi adicionada para `POST /api/v1/instances` quando
  `type=virtual-machine`: o Manager Go encaminha somente `MachineSpec` validado
  ao VMM Rust, com confirmação e auditoria. Não há tradução de `raw.lxc`,
  dispositivos Incus ou imagens remotas; containers exigem rootfs preparado.

- O Manager Go agora também atende aliases legados de ciclo de vida em
  `/api/v1/instances/{name}` para start, stop, restart, reset, delete, clone e
  state, encaminhando ações de VMs ao VMM Rust e exigindo confirmação/auditoria
  nas mutações. Rename e update avançado permanecem bloqueados.

- O Engine Rust passou a atualizar atomicamente o manifest de uma VM parada,
  preservando imagem e disco e aceitando apenas vCPU/memória dentro dos limites
  nativos. O Manager Go expõe `PUT /api/v1/instances/{name}` com confirmação,
  auditoria e teste de contrato; configurações Incus avançadas continuam
  recusadas.

- `VolumeController.java` foi removido do legado versionado neste lote. A
  implementação Rust/Go nativa passou a ser a fonte do contrato de volumes;
  `StoragePoolController.java` permanece por ainda conter NFS e metadados de
  pools sem equivalente nativo completo.

- `SnapshotController.java` foi removido. As operações de snapshot agora usam
  o VMM Rust com cópia offline protegida e o Manager Go; os aliases legados em
  `/api/v1/instances/{name}/snapshots` foram cobertos por teste HTTP.

## 2026-12-20: inventário nativo do firewall

- O Engine Rust consulta nftables diretamente com `nft -j list ruleset`, usando
  binário fixo, ambiente limpo e limite de 4 MiB. O Manager Go publica
  `GET /api/v1/firewall` com as regras reais do host.
- Este lote substitui a leitura Incus do FirewallController, mas não habilita
  mutações: compilação de políticas, rollback atômico e isolamento por bridge
  ainda precisam de testes específicos no Alpine.

## 2026-12-20: clone nativo offline de VMs

- O Engine Rust implementou `machine-clone <source> <target>`. A origem deve
  estar parada; o manifest e o disco RAW são copiados para arquivos temporários
  com `fsync` e rename atômico, e o destino existente é recusado.
- O Manager Go publica `POST /api/v1/machines/{name}/clone` com confirmação,
  ADMIN e auditoria dupla. Clone online, incremental ou de discos QCOW2 ainda
  não é alegado.

## 2026-12-20: console serial nativo de VMs

- O Engine Rust adicionou um segundo canal serial Unix por VM em
  `/run/openvcp/console/<name>.sock`, preservando o serial de laboratório em
  stdio. O comando interno `machine-console <name>` conecta esse canal e
  encaminha entrada/saída diretamente, sem shell.
- O socket permanece privado do appliance; não foi exposto como endpoint HTTP
  público. Passaram 32 testes Rust e `cargo clippy -D warnings`.

## 2026-12-20: remoção do ImageController Java

- `ImageController.java` foi removido do backend versionado após a paridade do
  inventário de imagens de VM estar coberta em Rust/Go e OpenAPI.
- `FirewallController`, `RoutingController` e `StoragePoolController` permanecem porque ainda têm
  operações mutáveis ou recursos Incus sem paridade nativa comprovada.

## 2026-12-20: inventário nativo de montagens

- O Engine Rust passou a ler `/proc/self/mountinfo`, decodificar escapes do
  procfs e expor filesystem, origem, mountpoint e opções reais no comando
  `mounts`.
- O Manager Go publica `GET /api/v1/mounts`. O lote é somente leitura: não
  aceita caminhos do cliente e não executa mount ou umount.

## 2026-12-20: inventário nativo de roteamento

- O Manager Go publica `GET /api/v1/routing`, projetando a tabela de rotas
  estruturada do Engine Rust (`ip -j route show`) com `source=kernel` e
  `managed=false`.
- O lote substitui a leitura de roteamento baseada em comandos Java/FRR sem
  habilitar BGP, EVPN, FRR ou alteração de rotas. Mutações continuam fora do
  contrato até existir validação e rollback específicos para Alpine.

## 2026-12-20: inventários Ceph e ZFS nativos

- O Engine Rust passou a consultar Ceph em JSON (`status`, `health`, `mon` e
  `osd tree`) e ZFS (`zpool list` e `zfs list`) com binários fixos, ambiente
  limpo e falha explícita quando os pacotes não estão instalados.
- O Manager Go publica `/api/v1/ceph/{operation}` e `/api/v1/zfs/{operation}`
  como leitura ADMIN. Nenhum pool, dataset, OSD ou snapshot é criado ou
  alterado neste lote; não há dados fictícios em Alpine sem esses drivers.

## 2026-12-20: inventário nativo de imagens

- `ImageController.java` ganhou substituição nativa para leitura: o Engine Rust
  expõe `images [machine]` e só aceita diretórios root-owned com `kernel` e
  `initrd` regulares, não vazios e sem escrita para grupo/outros.
- O Manager Go publica `GET /api/v1/images?type=machine` (ou
  `virtual-machine`) com fingerprint, arquitetura e formato `kernel-initrd`.
  Filtros desconhecidos são recusados; nenhum alias ou metadado Incus é
  inventado.
- Passaram 30 testes Rust, `go test ./...` e validação do OpenAPI. Imagens de
  containers permanecem fora do contrato até existir um repositório nativo
  liblxc com verificação de integridade.

## 2026-12-20: reinicialização nativa de máquinas

- O ciclo VMM aceita `restart` no Manager Go e no Engine Rust. A ação é
  validada, auditada e traduzida para `system_reset` pelo QMP, sem shell.
- OpenAPI e allowlist SQL foram atualizados; o contrato exige ADMIN e
  `confirm: true`.

## 2026-12-20: snapshots nativos offline

- O Engine Rust implementou `machine-snapshots`, criação, restauração e
  remoção de snapshots offline. A operação exige VM parada, disco RAW regular,
  nomes validados e gravação atômica por arquivo temporário + `fsync` + rename.
  Snapshots de VMs sem disco ou em execução são recusados explicitamente.
- O Manager Go publica os quatro contratos de snapshot com ADMIN, confirmação,
  auditoria dupla e allowlist SQL. O OpenAPI define o tipo `offline-copy` e não
  apresenta esse mecanismo como snapshot online, incremental ou QCOW2.
- Passaram 29 testes Rust, `go test ./...` e validação YAML do OpenAPI.

## 2026-12-20: contrato nativo de inventário do VMM

- O Engine Rust passou a expor `machines` e `machine-info <name>`, lendo apenas
  os manifests protegidos em `/var/lib/openvcp/machines` e reportando estado,
  imagem, vCPU, memória e disco sem consultar Incus ou fabricar dados.
- O Manager Go publica `GET /api/v1/machines` e `GET /api/v1/machines/{name}`;
  ambas as rotas exigem sessão ADMIN, retornam o envelope nativo e recusam
  falha do Engine como indisponibilidade. O OpenAPI e o teste de contrato foram
  atualizados.
- `InstanceController.java` permanece como compatibilidade para operações de
  criação e ciclo de vida até os comandos nativos terem paridade completa.
- Passaram `cargo test --offline --locked` (28 testes com sockets/KVM
  autorizados) e `go test ./...` no módulo Control Plane. Próxima etapa:
  conectar as mutações de máquina ao mesmo contrato, com auditoria e testes
  reais antes de retirar o controller Java.

## 2026-12-20: Manager integrado ao VMM e Runtime LXC nativo

- O Manager Go agora expõe criação, exclusão e ciclo de vida de máquinas:
  `POST /api/v1/machines`, `POST /api/v1/machines/{name}/{action}` e
  `DELETE /api/v1/machines/{name}`. Todos exigem ADMIN, confirmação explícita,
  validação de limites e duas entradas de auditoria antes/depois. O Manager
  executa somente argumentos separados do Engine; não há shell nem Incus.
- O contrato Rust recebe `machine create`, `start`, `shutdown`, `stop`,
  `pause`, `cont` e `delete`; `resume` na API é traduzido para `cont` no QMP.
  A lista de ações foi limitada para impedir comandos arbitrários.
- O Runtime LXC foi reforçado com consulta nativa via liblxc (`containers`,
  `container-info` e `status`) e ciclo de vida pelo shim C compatível com a ABI
  liblxc. A feature `lxc` continua explícita para builds sem os headers Alpine;
  o workflow do appliance já compila com `--all-features`. Não existe fallback
  de execução para Incus.
- Validações: `go test ./...`, 28 testes Rust, `cargo clippy -D warnings` e
  validação YAML do OpenAPI passaram. O ambiente local não possui headers de
  liblxc/pkg-config; a compilação da feature será confirmada no job Alpine.

## 2026-12-20: API Go para Runtime LXC nativo

- O Manager Go agora publica `GET/POST /api/v1/containers`,
  `GET /api/v1/containers/{name}` e `POST /api/v1/containers/{name}/{action}`.
  A API suporta inventário, criação do perfil validado e `start`, `shutdown` e
  `force-stop`, sempre com ADMIN, confirmação e auditoria dupla.
- O Manager chama exclusivamente `containers`, `container-info` e
  `container <op> <name>` do Engine Rust; não há comando shell, chamada Incus
  ou dados fictícios. Remoção de rootfs permanece deliberadamente ausente.
- OpenAPI, allowlist SQL e testes do Control Plane foram atualizados. Os testes
  de `openvcp-api` e `openvcp-manager` passaram; a feature liblxc será validada
  no build Alpine, que dispõe dos headers e da biblioteca nativa.

## 2026-12-20: capacidades reais de storage no Manager

- O Manager Go agora publica `GET /api/v1/storage-capabilities`, alimentado
  diretamente pelo comando Rust `storage-capabilities`. A resposta lista os
  drivers instalados e cada capacidade (`snapshot`, `clone`, `resize`,
  `shared`, `thin`, `migration`, `backup` e `encryption`) sem inferência ou
  dados fictícios.
- OpenAPI, teste de contrato e documentação de migração foram atualizados.
  Este endpoint é somente leitura; criação de volumes, resize destrutivo,
  snapshots e formatação continuam bloqueados até drivers e proteção de disco
  possuírem paridade comprovada.

## 2026-12-20: volumes nativos do Directory Storage

- O Engine Rust implementou `volumes`, `volume-info`, `volume create` e
  `volume delete` sobre `/var/lib/openvcp/pools/<pool>/volumes`, usando arquivos
  RAW com `O_EXCL`, modo 0600, limites de 16 MiB a 1 TiB e nomes validados.
  Nenhum caminho fornecido pelo cliente é aceito e o diretório do pool é
  resolvido exclusivamente pelo identificador validado.
- O Manager Go publica os contratos de listagem, detalhe, criação e remoção em
  `/api/v1/storage-pools/{pool}/volumes`, com confirmação, ADMIN, auditoria
  dupla e allowlist SQL para `volume.create` e `volume.delete`.
- Resize, snapshots, clone, formatação, LVM, NFS, Ceph e qualquer operação em
  disco de sistema permanecem explicitamente fora do contrato até testes de
  proteção e drivers reais. Passaram 29 testes Rust, `go test ./...` e a
  validação YAML do OpenAPI.

## 2026-12-20: estado real do VMM via QMP

- `machines` e `machine-info` deixaram de reportar `stopped` fixo. Quando o
  socket QMP existe, o Engine Rust negocia capacidades e consulta
  `query-status`; quando não existe, o manifest válido continua sendo
  reportado como `stopped`.
- A mudança preserva a fronteira de segurança: nenhum socket ou nome vindo do
  cliente é usado sem validação, e falhas QMP não são convertidas em dados
  fictícios. Passaram 29 testes Rust e `cargo clippy -D warnings`.

## 2026-12-20: primeira mutação de rede migrada para Rust

- `engine/openvcp-engine/src/fabric.rs` agora restaura bridges de forma
  idempotente e executa somente `set-state` (`up`/`down`) e `set-mtu` (576–65535)
  para interfaces não-loopback. O protocolo do socket continua fechado e sem
  shell/path fornecido pelo cliente.
- `control-plane/openvcp-api` expõe os contratos nativos de estado e MTU com
  autorização ADMIN, validação estrita e auditoria dupla. `manager-role.sql`
  permite somente os novos eventos `interface-*.update` e resultado
  `updated`. OpenAPI foi atualizado.
- `NetworkController.java` foi removido do módulo Spring: as rotas cobertas
  agora têm implementação Go/Rust publicada. Os demais controllers Java e
  integrações Incus permanecem até cada contrato atingir paridade comprovada.
- Segundo lote: `AuditController.java`, `EventController.java` e
  `TaskController.java` foram removidos. O Manager Go já fornecia esses
  envelopes e estatísticas a partir do PostgreSQL, com limites e autorização
  cobertos por testes.
- Terceiro lote: `MetricsController.java` foi removido. Era um proxy Spring
  incompatível com o serviço Go de observabilidade; a coleta local permanece
  no Engine Rust, sem dependência Java.
- Quarto lote alinhado a `pt/openccp.md`: `TenantController.java`,
  `VdcController.java`, `VdcResourceController.java` e `QuotaController.java`
  foram removidos do OpenVCP. Multi-tenancy, VDC e quotas passam a ser
  responsabilidade exclusiva do OpenCCP Go; o OpenVCP não cria dados fictícios
  nem executa isolamento de tenants.
- Quinto lote: o Engine Rust passou a emitir `metrics-json` a partir de uma
  única leitura de `/proc`; o Manager Go expõe `/api/v1/memory` e
  `/api/v1/compute`. Só depois dessa implementação e dos testes foram
  removidos `MemoryController.java` e `ComputeController.java`.
- Sexto lote: o Engine Rust passou a expor `pool-resources` e o Manager Go
  publica `/api/v1/storage-pools/{name}/resources`. `StoragePoolController.java`
  ainda não foi removido porque NFS, Ceph, update e metadados persistentes
  continuam sem paridade nativa.
- Sétimo lote: o Engine Rust ganhou inventário e ações OpenRC com allowlist;
  o Manager Go adicionou `/api/v1/services` com auditoria. Depois dos testes,
  `ServicesController.java` foi removido por depender de `systemctl`, que não
  é requisito do OpenVCP Alpine.
- Oitavo lote: o Engine Rust passou a inventariar, detalhar, instalar, remover
  e atualizar pacotes através do APK, com confirmação, auditoria e rotas Go.
  `PackagesController.java` foi removido após a validação do contrato.
- Nono lote: o Engine Rust passou a fornecer inventário de sistema Alpine via
  procfs, exposto em `/api/v1/system`. As mutações do `SystemController.java`
  continuam preservadas até serem substituídas e auditadas em Rust.
- Décimo lote: a listagem de processos foi migrada para `system-processes` no
  Engine Rust e `/api/v1/system/processes` no Manager Go. Sinais e demais
  mutações ainda permanecem no Java até a implementação segura correspondente.
- Décimo primeiro lote: sysctl nativo foi adicionado ao Engine Rust e à API Go,
  com validação de chave/valor, confirmação e auditoria. Hostname, timezone e
  sinais ainda permanecem no `SystemController.java`.
- Décimo segundo lote: hostname agora é alterado pelo Engine Rust, com
  confirmação, validação e auditoria na API Go. Timezone e sinais continuam
  pendentes antes da remoção completa do `SystemController.java`.
- Décimo terceiro lote: timezone agora é lido e alterado pelo Engine Rust,
  usando zoneinfo e auditoria Go. Sinais de processos são o último bloco
  mutável relevante antes da retirada completa do controller Java de sistema.
- A matriz completa da retirada Java está em [java-migration.md](java-migration.md).
  DHCP/DNS/NAT/VLAN/bond/VXLAN/OVS/OVN e mutações destrutivas de disco continuam
  explicitamente fora do escopo nativo até haver paridade testada.
- Validações: 19 testes Rust, clippy com warnings como erro, `go test ./...`,
  `go vet ./...`, OpenAPI carregado com PyYAML e `git diff --check` passaram.
  Os sockets Unix exigiram execução autorizada fora do sandbox.

- Fase 0 registrada em [auditoria.md](auditoria.md) e [inventario.md](inventario.md). Alterações desta etapa restritas a esses dois arquivos e progresso.md.
- Verificações de leitura do Git, PVE, imagens e identificação offline dos três sistemas. Conferência de controllers, pares REST únicos e sequência Flyway contra os fontes. Sem build, testes de aplicação, alteração de infraestrutura ou validação do banco.
- Pendências de evidência incluem a conversa externa, conteúdo e backups dos discos, divergência RAW, memória disponível, SSH e KVM nos guests. Rocky 10.2 nas três VMs. Nenhuma autorização de instalação presumida.
- Próxima tarefa de código em Alpine x86_64 com musl e OpenRC: testes de contrato de POST /api/v1/auth/login e GET /api/v1/hosts consumido pelo React, com casos de negação e verificação de ausência de segredos. Cobrir a console com testes de acesso antes da abertura de sessão Incus. Resolver a sobreposição de GET /api/v1/metrics e /latest entre Java e Gin antes do corte.
- Decisões operacionais pendentes: versão Alpine e mídia verificada, destino e teste dos backups, janela com capacidade, estratégia de preservação e autorização por VM. Manter os discos atuais até aprovação. ISO própria depois da prova do motor nativo.

## Fase 1 · limite HTTP

- api/openapi/v1.yaml e control-plane/openvcp-api descrevem e exercitam login e listagem de hosts. Testes Go com doubles locais e go vet passaram com cache isolado em /tmp. YAML carregado com PyYAML.
- Sem listener ou troca de tráfego. Auth e Inventory ainda precisam de implementações reais. GET /hosts em Go devolve lista vazia sem cadastrar o host local automaticamente. A decisão de bootstrap explícito requer validação antes do corte. Login limita o corpo a 16 KiB e unifica recusas de credenciais.
- Próxima validação de paridade em ambiente descartável com Java, PostgreSQL e frontend. Confirmar também o tratamento de campos opcionais e a política de leitura entre tenants.

## Fase 1 · Engine

- Cargo.toml, Cargo.lock, engine/openvcp-engine e .github/workflows/native.yml. Diagnóstico somente de leitura com `cargo run --locked -p openvcp-engine -- preflight`. Código 0 indica presença dos pré-requisitos sondados, 1 indica falta ou erro e 2 indica uso incorreto.
- cargo fmt, cargo test e cargo clippy passaram localmente em GNU/Linux. O diagnóstico no sandbox retornou 1 como esperado, com cgroups e namespaces visíveis, sem Alpine, musl, OpenRC, APK ou dispositivo KVM visível. Esse ambiente não representa os computes.
- CI proposta em Alpine 3.23, versão de teste sem decisão de instalação. Validar resultado remoto. O diagnóstico não abre /dev/kvm, não comprova permissões ou delegação, nem testa liblxc. Próximos passos incluem validar headers e vínculo liblxc no Alpine e comparar contratos REST com o Java.

## CI · primeira execução

- A execução 50539361091 falhou ao resolver clippy via APK. Usar o provedor de cmd:cargo-clippy. Nos workflows ci.yml e release.yml, avaliar a presença de módulos após checkout e corrigir o YAML do passo manual de Terraform. Validação local dos três YAMLs com PyYAML. Nenhuma release disparada.

## Fase 1 · Mineral Iris

- CI Alpine nativa passou na execução 50539596924, commit 8201b28. Sem teste privilegiado. A CI de release não foi executada.
- BRANDING.md, tema CSS, main.tsx, Tailwind e ErrorBoundary passam a compartilhar a paleta. Contraste calculado em sRGB, validação do lock e nova etapa de build na CI Alpine. Node indisponível localmente. Pendente revisão visual das telas e dos estilos locais.

## Fase 1 · métricas nativas e build React

- engine/openvcp-engine/src/main.rs e metrics.rs adicionam `cargo run --locked -p openvcp-engine -- metrics`. Leitura de /proc, sem Incus, de CPU lógica online, memória total, memória usada estimada por MemTotal menos MemAvailable e carga de um minuto. Mantidos nomes e labels Prometheus do agente. Não enviar ambas as fontes ao mesmo destino antes de comparar semântica e evitar duplicidade.
- Três testes Rust, Clippy e leitura real local passaram. A coleta representa a visão de procfs, sem ajuste por cgroup. Integração OTLP e coleta por workload pendentes.
- A CI 50540041622 passou no job nativo. O build da UI apontou apenas quatro imports Space não usados. As correções locais preexistentes de Compute, Memory, Pools e Quotas entram em commit separado. O workspace pnpm declara o pacote raiz desde 1ddb260.

## Fase 2 · Manager em Go

- control-plane/openvcp-manager, openvcp-auth, openvcp-api e internal/postgres usam Go 1.26, pgxpool, bcrypt e golang-jwt. Mantidas tabelas Flyway V1, V8 e V10. Sem escrita de domínio ou alteração de migrations. Ver [guia de validação](../../control-plane/README.md).
- go test e go vet locais passaram com Go 1.26.12. PostgreSQL local ausente, integração configurada em .github/workflows/native.yml para cluster efêmero com peer, sem TCP e sem a seed V2.
- Inventário global restrito ao ADMIN atual e no JWT. Sem associação host-tenant no esquema. Não encaminhar tráfego até comparar com o Java, verificar as permissões, proteger a borda e resolver diferenças de inventário ao vivo.

## Fase 3 · consulta local de estado

- engine/openvcp-engine/src/workload.rs, workload/qmp.rs, lxc.c, build.rs e manifestos. WorkloadDriver tem somente status. QemuDriver negocia QMP por /run/openvcp/qmp/<nome>.sock. LxcDriver com --features lxc usa a ABI da liblxc instalada e diretório /var/lib/openvcp/lxc. Reservar esses caminhos ao serviço, sem escrita por usuários de workload. Não há criação ou alteração de instâncias.
- Seis testes Rust e Clippy passaram localmente sem a feature lxc. CI 50541039711 passou no React e nos testes Go, parou nos metadados VCS durante go build. Correção limitada ao caminho do checkout no job. Validação prevista de PostgreSQL efêmero, QEMU sem disco e sem KVM via TCG e caso de container ausente com liblxc. Nada disso comprova boot ou isolamento de workload real.

## Fase 2 · histórico de operações

- CI 50541266485 passou nos dois jobs, inclusive PostgreSQL temporário, consulta QMP real em TCG e vínculo liblxc com container ausente. Nenhuma VM do PVE foi acionada.
- control-plane, api/openapi/v1.yaml e .github/workflows/native.yml adicionam GET de tasks, tasks/statistics, events e audit. RBAC comum, ordenação e limite por consulta. As séries usam uma consulta agregada. Mantido successRate como contagem por compatibilidade. Testes Go e vet locais passaram. Validar V4 e V5 na CI. Nenhum controller Java removido.

## Fase 4 · modelo local de cluster

- Execução 50541549849 passou nos jobs Alpine e React, cobrindo as seis rotas em banco temporário. O modelo de cluster está em control-plane/openvcp-cluster e openvcp-scheduler. Apenas biblioteca, sem listener de rede ou gravação de alocações. O Manager continua restrito a HTTP local.
- Testados TLS 1.3 mútuo com certificados efêmeros, URI matriculada e recusada, estado ONLINE/DEGRADED/OFFLINE/MAINTENANCE, repetição de heartbeat, seleção por capacidade e contenção de 16 reservas. go vet e go test locais passaram. go test -race -count=3 passou nos dois pacotes. Reservas pendentes e sequência se perdem ao encerrar o processo. Não usar para autorizar execução antes de persistir, auditar e reconciliar.
- Proxmox em 19/12/2026, somente leitura. Três VMs continuam paradas. Catálogo PBS contém backups UTC de 2091 às 06h55m55, 2092 às 07h16m58 e 2093 às 07h18m11. Integridade e restauração não verificadas. RAM disponível 14 GiB. Não iniciar instalação ou mudança de discos sem aprovação da estratégia de preservação.

## Alpine · serviço do Manager

- Adicionados modelos .initd e .confd em os/alpine/openrc, sondas de vida e prontidão no Manager e teste do processo sem root em tests/alpine e .github/workflows/native.yml. Validada a sintaxe sh, go test e vet. Nenhum serviço instalado. Pendente validar o boot OpenRC e a identidade do SO em VM autorizada.

## Fase 4 · heartbeat gRPC

- Checkpoint d147d6c aprovado na CI Alpine 50542367441. Adicionados contrato em api/proto, stubs, transporte mTLS e binário de compute no módulo control-plane, integração com Manager e scheduler, GET /api/v1/cluster/nodes, modelos OpenRC e job de teste em loopback. Configuração em control-plane/README.md. Sem alteração das VMs.
- Testes Go com detector de corrida em loopback e go vet passaram. Verificados certificado ausente e URI não matriculada, replay, conflito de sequência, perda de saúde, seleção pelo scheduler com fixture e leituras reais do agente via TCP local. Builds locais, shell e leitura YAML passaram. go list não encontrou Incus no cliente novo.
- A presença fica em memória. O agente não anuncia recursos alocáveis ou runtimes até existir contabilidade confiável. Pendente validar OpenRC em guest, rotação, persistência, integração com Engine e homologação nas VMs.

## Fase 4 · visualização opcional

- frontend/openvcp-ui adiciona ComputeNodes, testes de componente e integração na página Clusters. VITE_NATIVE_CLUSTER=true habilita a consulta administrativa e o proxy de desenvolvimento para a única rota nova. CI inclui Vitest e build com a flag ligada. Sem tráfego de produção modificado.

## Standalone · Openvcp e ovc

- Perfil x86_64 em os/kernel, configuração efetiva conferida na execução 50544086127. A CLI pública passa a ser ovc. Os testes de sessão privada, nomes de workloads, consulta local de máquina, health e métricas passaram no Alpine na execução 50544386201. Mantidos os identificadores técnicos de drivers e contratos internos.
- Identidade em frontend, BRANDING.md e os/alpine/standalone. Removida a indicação de credenciais demo. A CI 50565843002 iniciou o perfil com kernel de referência, sem discos ou rede externa. O guest comprovou ovc health, PostgreSQL, Manager e título da console. Artefatos e limites em os/README.md.
- A validação do kernel próprio é separada. O appliance não deve ser instalado em produção. Faltam bootstrap persistente, matrícula segura do compute local, OpenRC em boot normal, validação de aceleração e ciclo de vida real. Nenhuma mudança no Proxmox ou nas VMs.

### Organização OpenVCP e separação dos projetos

- Perfil público em OpenVCP/.github, profile/README.md e profile/assets/openvcp.svg. Título verificado na organização. Pioneirismo tratado como objetivo.
- OpenVCP/openvcp é o destino do appliance. Módulos Go, protobuf, Makefile, scripts, workflows, os/ e referências de documentação ajustados. A CLI é um submódulo fixado em e9f8d6e. Provider e materiais de proteção de dados passaram aos projetos próprios. Integrações legadas permanecem até a paridade.
- Passaram go test e go vet no control-plane e na CLI, inclusive loopback do agente, comparação SHA-256 da CLI, bash -n e make -n build.
- Próxima etapa é validar a CI da organização e o boot com kernel próprio. Configurar leitura privada da CLI antes de atualizar a revisão. Repositório anterior preservado para histórico de PRs, release e artefatos.

### Verificação de runtimes no ramdisk Alpine

- tests/alpine/init-test e boot.sh agora verificam cgroups v2, consulta QMP sem root e estado LXC via CLI. Documentado em os/README.md.
- Seis testes Rust passaram fora do sandbox que bloqueava sockets Unix. Sintaxe dos scripts e YAML verificada. Boot integrado pendente na CI.
- CI 50570751060 recebeu HTTP 429 do Maven Central. O job de segurança em .github/workflows/ci.yml tenta restaurar o cache do backend antes do Trivy. Sem cache disponível a consulta remota ainda é necessária.
- CI 50572077892 passou na interface e apontou imports fora de ordem após mudança de módulo. Cinco arquivos Go formatados, go vet e testes com loopback passaram. O workflow native agora identifica os arquivos divergentes.

### Appliance e roadmap da organização

- OpenVCP/.github 578de41 publicou ROADMAP.md e o diagrama abaixo do banner. A ordem das imagens e o link foram verificados no perfil público.
- tests/alpine/verify_rootfs.py e test_verify_rootfs.py integrados ao workflow native antes do boot. Cinco testes locais passaram. Os três checksums do artefato 50572228660 e seu rootfs foram conferidos. A versão do PostgreSQL distribuída pelo Alpine e o binário GnuTLS exigiram tratamento específico documentado em os/README.md.
- Próxima verificação é a execução integrada na branch e depois o boot com kernel próprio. Instalação persistente continua pendente.

### Correção do endereço oficial

Repositório OpenVCP/openvcp (ID 1503893069). Caminho dos módulos, Protobuf, links e os-release atualizados. Testes e vet do plano de controle passaram. Agente legado compilado sem testes próprios.

### Boot com kernel 6.18.68-openvcp

- Execução 50567029809 no repositório anterior concluída em emulação, com marcador de sucesso no job 156051276148. É uma revisão anterior à separação dos repositórios.
- tests/alpine/kernel-modules.sh validou nove módulos do pacote dessa execução e rejeitou uma cópia de teste com o módulo AMD no lugar do Intel. Verificação incluída em .github/workflows/native.yml antes de montar o perfil próprio. Procedimento em os/README.md.
- A CI geral da main 50573711459 continua bloqueada por HTTP 429 do Maven Central no Trivy. Pendente repetir o ciclo de kernel na organização e testar aceleração em infraestrutura autorizada.

### Preparação da validação KVM

- Diagnóstico somente leitura no ve-one em 20/12/2026. /dev/kvm disponível para root e grupo kvm, nested=Y, 14 GiB disponíveis na amostra. VMs 2091 a 2093 paradas, CPU host. Acesso ao dispositivo dentro dos nós ainda não verificado.
- tests/alpine/kvm_boot.py exige KVM ativo confirmado via QMP antes de iniciar a vCPU e valida o boot pelo console serial. os/README.md documenta o procedimento. .github/workflows/native.yml executa somente os testes unitários de test_kvm_boot.py.
- Dez testes Python passaram. Verificados SHA256SUMS, kernel, initramfs e rootfs da execução 50567029809. Pendente autorização específica para o teste em hardware. Boot emulado não comprova KVM.

### Boot com aceleração KVM no ve-one: 20/12/2026

Teste autorizado do artefato 50567029809 com tests/alpine/kvm_boot.py da revisão c70b477. Processo sem root (nobody, grupo kvm, no-new-privs), 1 vCPU host, 2048 MiB, sem discos ou rede. SHA256SUMS passou para os três arquivos. O monitor confirmou aceleração antes de liberar a vCPU. O processo terminou com código zero.

```text
QMP query-kvm: present=true enabled=true
Kernel 6.18.68-openvcp
Openvcp KVM boot passed
```

SHA-256 da imagem de kernel e do initramfs usados no boot

```text
a7b71c5fddd233ad0576ca7200d280ac97173e0c8c7ae004953348063bafc684  vmlinuz-openvcp
6b327c7e98a882d29351d872c350763ceedde21caeeaa33b5a97d49d779c3904  initramfs-openvcp-test
```

As VMs 2091, 2092 e 2093 estavam paradas antes e depois. O teste comprova KVM no host. A próxima validação é iniciar uma carga com KVM dentro do appliance. ROADMAP.md e profile/README.md da organização distinguem os dois marcos.

### KVM aninhado e LXC em RAM: 20/12/2026

- Teste autorizado no ve-one com o artefato 50567029809. O kernel 6.18.68-openvcp concluiu o boot em dois níveis com KVM confirmado via QMP. A ovc observou a VM interna em execução. O contêiner iniciou, escreveu o marcador de prontidão, passou nas verificações de UID e cgroups v2 e parou. As VMs 2091 a 2093 permaneceram paradas nas verificações antes e depois.
- tests/alpine/nested_boot.py e nested-probe.sh montam o laboratório. kvm_boot.py exige os dois marcadores e test_kvm_boot.py rejeita evidências parciais. Onze testes Python passaram. A montagem inicial precisou descarregar o buffer antes de anexar o CPIO. A consulta de estado da VM recebeu até três tentativas. Procedimento em os/README.md.
- Próxima etapa é controlar o ciclo de vida pelo Engine com autorização e auditoria via Manager. Persistência, rede externa e desligamento gracioso não testados aqui.

### Controle local de cargas e mídia de diagnóstico

- Engine Rust e CLI integrados em fee7838, d72677f e 7a3e995, com CLI 099d81e. Definições exclusivas, VM em primeiro plano com KVM obrigatório, pausa e retomada via QMP, volume RAW opcional via VirtIO, perfil LXC não privilegiado e operações diretas da liblxc. O administrador ainda prepara a imagem e o rootfs. O desligamento ACPI da VM foi testado no protocolo, sem evidência de resposta de um sistema convidado em execução.
- A política do GitHub recusou deploy keys. O segredo temporário foi excluído. A CI usa a revisão do submódulo, patch gerado pelo script os/alpine/sync-ovc.sh e hashes de fontes. Não há credencial nova no repositório.
- No laboratório autorizado, o artefato 50567029809 com os programas Alpine de 50622626404 passou no boot KVM aninhado, bloqueio de início duplicado, pausa, retomada, verificação RAW de 16 MiB e estados do contêiner. O perfil LXC adulterado foi recusado. Controle de limites, desligamento normal, novo início e parada forçada verificados no ramdisk sem rede externa. Nenhum disco do host anexado.
- Agente, heartbeat e console em a9f5323. Testes Go, vet, consulta de API KVM, loopback mTLS e CI 50622943653 aprovados. Dez testes Rust, Clippy, onze testes Python e testes da CLI passaram. A capacidade alocável permanece separada do acesso ao dispositivo.
- ISO de diagnóstico em 74741de. Testes locais com GRUB em BIOS e UEFI concluíram o boot em emulação. Documentação em os/README.md. Produção, persistência após reiniciar o appliance, APIs de mutação com autorização e auditoria, rede por carga e implantação do cluster continuam pendentes.
- Validação integrada em 20/12/2026. Execução 50623201791 com kernel da 50573997782 passou nos jobs native, ui e standalone, incluindo BIOS e UEFI. Artefato standalone 17364104281 verificado e testado no ve-one com nested_boot.py sem substituição dos programas. Marcadores de KVM nos dois níveis e LXC aprovados. As VMs 2091 a 2093 permaneceram paradas nas verificações. ISO de diagnóstico 17364194400.

### CLI interna dos appliances

- OpenVCP/ovc b5f87f0, appliance 42e267e, Backup d6e3c2b, organização 09e211e. Destino Linux x86_64 exclusivo dos sistemas com ID openvcp e openvcp-backup. Makefile e scripts de distribuição não instalam ovc no host nem geram versões para outros sistemas.
- OpenVCP usa `ovc mc` e `ovc ct`. Aliases extensos preservados. O comando start de máquina continua em primeiro plano. O perfil Backup oferece `ovc backup storage`, ajuda e versão. A identificação é uma verificação de ambiente, sem substituir permissões ou autenticação.
- Testes Go e vet passaram, Windows, macOS e FreeBSD foram excluídos. O host recusou executar a CLI. Teste não privilegiado da camada do Backup em chroot mediu o sistema de arquivos real e recusou mc, ct e login. O serviço de recuperação independente ainda está pendente.
- Laboratório KVM no ve-one com a CLI atualizada no ramdisk da execução 50623201791. Criação, início, pausa, retomada e estados de máquina com mc e ciclo LXC com ct passaram. As três VMs existentes continuaram desligadas. A ISO de diagnóstico permanece distinta de um instalador persistente.
- CI da CLI 50624966603 e CI do appliance 50624970215 concluídas com sucesso, incluindo BIOS e UEFI. ISO 17365867283 verificada localmente em .projects/artifacts/50624970215.

## 2026-12-20: CLI nativa f1bfd32

- Atualizados cli/openvcp-cli, entradas de reconstrução e sincronização em os/alpine, os/README.md e tests/alpine/nested-probe.sh. A reconstrução inclui os pacotes internal. O perfil Backup usa a mesma revisão.
- Passaram go vet, go test, build estático, recusa fora do appliance, restrições Windows/macOS e teste de capacidade e bloqueio de computação em chroot do Backup.
- No ve-one, sobreposição temporária da CLI e Engine no initramfs local, kernel 6.18.68-openvcp. Passaram boot KVM aninhado, criação por flags, listagem de máquinas, pausa e retomada, LXC não privilegiado, listagem YAML e confirmação de force-stop. VMs 2091 a 2093 desligadas antes e depois. Sem nova ISO.
- Compatibilidade exige acrescentar --yes nos scripts de parada forçada. Próximo passo é validar ns list e autenticação com Manager e nós reais. Seleção de nó e rede dependem de suporte no Engine e Manager.

## 2026-12-20: Histórico administrativo da ovc 6a8f160

- Atualizados cli/openvcp-cli, os/alpine/sync-ovc.sh, revisão, patch e hashes. A reconstrução inclui o README da CLI usado pelo teste de sessão documentada. Backup acompanha a revisão.
- Passaram verificação de módulos, vet, testes da CLI e openvcp-api, compilação estática e consulta de capacidade do Backup em chroot.
- task list, ev list e audit list preservam o envelope padrão e aceitam --limit e --output. A sessão do README usa transporte HTTP de teste. Próxima validação pendente com Manager e PostgreSQL reais.

## 2026-12-20: Login e autorização no boot de laboratório

- Atualizados tests/alpine/{session.go,init-test,boot.sh,verify_rootfs.py,test_verify_rootfs.py}, os/alpine/standalone/Dockerfile, os/README.md e .github/workflows/native.yml.
- Boot KVM descartável no ve-one com kernel 6.18.68-openvcp, CLI 6a8f160 e init de teste sobrepostos ao artefato local. PostgreSQL e Manager reais. Passaram login por PTY, sessão 0600, hosts, limite e ordenação de tarefas, estatísticas, eventos YAML, auditoria em tabela, HTTP 403 após revogação de ADMIN e logout. VMs 2091 a 2093 paradas antes e depois.
- Passaram go vet do auxiliar, 11 testes Python e conferência do rootfs local. O diagnóstico usa credenciais efêmeras. Nenhum bootstrap de administrador persistente foi instalado. A ISO de laboratório usa o ramdisk de teste. Nenhuma ISO foi gerada localmente.
- Próxima etapa é validar ns list com agente autenticado por mTLS. O Manager isolado ainda não possui matrícula de compute.

## 2026-12-20: Inventário mTLS do appliance

- tests/alpine/init-test, tests/alpine/boot.sh e os/README.md agora cobrem matrícula por URI, CAs distintas em RAM, heartbeat gRPC em loopback e consulta da CLI autenticada.
- No ve-one, boot descartável com KVM e PostgreSQL real. O agente apareceu ONLINE em ns list com CPU, memória e disco. Encerramento do agente e Manager por PID antes do banco. Sem alterações nas VMs 2091 a 2093.
- Limites atuais incluem um único agente local, sem reserva de capacidade ou persistência após reboot. Próxima etapa é validar matrículas e serviços OpenRC entre appliances separados.

## 2026-12-20: OpenRC no boot standalone

- Alterados os/alpine/standalone/{Dockerfile,nginx.conf}, tests/alpine/{init-test,boot.sh,iso-boot.sh} e os/README.md. O serviço Alpine espera /run/nginx/nginx.pid. O PID anterior fazia o OpenRC indicar falha mesmo com o processo em execução.
- Scripts passaram em sh -n e o init recusou execução fora do PID 1. Boot KVM descartável em ve-one com kernel 6.18.68-openvcp, CLI 6a8f160, configuração nginx e init sobrepostos em RAM. OpenRC 0.63 iniciou os quatro serviços. Após reiniciar Manager e agente, ns list voltou a ONLINE e a consulta de auditoria preservou a sessão. Revogação de ADMIN e desligamento ordenado passaram.
- VMs 2091 a 2093 desligadas antes e depois. Sem acesso aos discos dessas VMs. O PID 1 é de diagnóstico. Próxima etapa é separar o provisionamento inicial da inicialização recorrente e testar persistência em armazenamento descartável.

### Regressão aninhada de 505fafe

No ve-one, o ramdisk temporário com as alterações acima foi carregado nos dois níveis. A VM de 2048 MiB executou o Engine e a ovc para criar, iniciar, pausar e retomar a VM de 960 MiB. O console da VM interna confirmou o marcador de ciclo OpenRC completo. Passaram também o ciclo LXC sem privilégios e o desligamento do appliance externo. As três VMs existentes permaneceram paradas. A memória do ensaio não define mínimo de produção.

## 2026-12-20: Bootstrap e contrato de appliances

- 191830c e 85cf59e incluem o bootstrap Go, imagem UEFI offline, init persistente, teste de dois boots, workflow Alpine e documentação em os/installer. A análise em docs/v2/appliances.md cobre os três produtos, VCPUI e o bloqueio da retirada de Java.
- Passaram go mod verify, go vet e go test do Control Plane, testes Python do verificador e dois boots UEFI KVM com imagem construída localmente a partir do rootfs de laboratório atualizado. A primeira tentativa revelou o carregamento incorreto de GPT/FAT e outra detectou eco do código. Ambos foram corrigidos e o ensaio foi repetido com código novo. Testadas recusas, sessão, desligamento autenticado, auditoria única e identidade persistente. VMs 2091 a 2093 mantidas desligadas.
- Pendente validar perfis e console restrita de ponta a ponta, recuperação de falha de energia e migração do legado. A imagem é para laboratório e não instala sobre discos existentes.

## 2026-12-20: HCI e migração do inventário de discos

- Roadmap da organização atualizado em 17ed22c e c4c1941. O escopo inclui SDS, SDN, Backup independente, prioridades, exemplos, VLANs e 39 comandos. CLI 50e7577 e appliance b67aec6 passaram nos [dois boots UEFI](https://github.com/OpenVCP/openvcp/actions/runs/50667296174) com consultas de disco e interface. Backup 58c943f manteve o perfil separado.
- e1217f9 move a origem do SQL nativo para migrations e o papel de banco para o appliance. Conferidas 22 migrations byte a byte na origem e no classpath gerado por Maven. Saíram do reator Maven e do gateway sete módulos que continham apenas POMs (cluster, storage, network, scheduler, tasks, events e reconciler). As árvores de dependências de execução antes e depois continham as mesmas 140 bibliotecas externas. Esse teste não é uma compilação completa do backend.
- 8fe9e98 e 12d1be2 adicionam discos ao Engine Rust, API Go, OpenAPI e testes Alpine. Passaram cargo fmt, clippy, 12 testes Rust locais, inventário sem privilégios, go vet, testes Go e [CI Alpine](https://github.com/OpenVCP/openvcp/actions/runs/50668008309). A CI confirmou inventário com ADMIN e recusa após revogação. O sandbox local impediu sockets Unix no primeiro teste QMP. A repetição autorizada passou.
- Restam 102 fontes Java rastreadas. O DiskController local inclui mutações sem paridade e foi preservado. Próximas ações são validar campos de dispositivos reais na API instalada, proteger discos de sistema e migrar redes por contrato. Nenhum disco foi formatado e nenhuma configuração de rede foi alterada por esta fase.

## 2026-12-20: OpenCCP, contrato de fabric e rede única

- OpenCCP (Open Cloud Computing Platform) entrou no ecossistema como quarto appliance: a camada de cloud, multi-tenant e recursos (IaaS). Somente o OpenCCP tem multi-tenancy; OpenVCP, Backup e Observability permanecem sem modelo de tenants. O OpenCCP não executa VMs de clientes diretamente: consome as APIs dos appliances e gerencia distribuição, disponibilidade, comercialização e isolamento. O repositório OpenVCP/openccp foi inicializado com README.md e ROADMAP.md a partir de pt/openccp.md: 39 namespaces da OVC com prioridades, hierarquia Provider → Region → Zone → PVDC → VDC, dez papéis de RBAC, versões v0.1.0 (Cloud Foundation) a v1.0.0 (Enterprise Cloud) e os-release com ID=openccp. O roadmap da organização (c912b59 e 9663fdd), o perfil e pt/appliance.md declaram agora quatro appliances.
- Os commits 028b20a, f331cd9, f48b6ab e 99671f2 não haviam sido registrados neste checkpoint. O Engine protege a árvore de blocos e acrescenta os drivers Local Directory e Bridge isolada com inventários de pools, interfaces e redes e restauração de bridges na inicialização. O Manager autoriza e audita a criação nativa pelo socket /run/openvcp-driver/control.sock, com driver fixo, validação de nome, confirmação e auditoria dupla. A VCPUI entrou na ovc e a persistência com controle de acesso foi exercida no Alpine. Os módulos common e rbac, apenas com POMs, saíram do reator, somando nove módulos POM-only aposentados desde c018881.
- Este incremento conclui a rede por contrato: GET /api/v1/networks/{name} e GET /api/v1/storage-pools/{name} filtram o inventário do Engine sem repassar o nome do cliente ao processo, com 400 para nome inválido ou inexistente. O OpenAPI documenta as sete rotas de fabric e os schemas Network, NetworkInterface, StoragePool e FabricCreateResult, antes ausentes do contrato. O session-probe consulta pool e rede únicos com sessão ADMIN no boot, incluindo 400 para recursos inexistentes, e a rota literal de interfaces prevalece sobre {name}.
- go test com OPENVCP_TEST_LOOPBACK, go vet, gofmt, build do probe com CGO_ENABLED=0, sh -n no init-test e leitura PyYAML passaram localmente com a toolchain Go 1.26.0. CI e boot de laboratório seguem pendentes.
- Próximas ações do contrato de rede: rotas somente de leitura e as mutações de MTU, estado de interface, uplink e remoção apenas após paridade e autorização. Validar campos de dispositivos reais na API instalada e a persistência das reservas de cluster continuam abertas.

## 2026-12-20: Rotas de fabric, remoção autorizada e matriz de quatro perfis

- O commit 281db91 conclui o ciclo de vida de fabric: `GET /api/v1/networks/routes` projeta a tabela de rotas do kernel em forma nativa estruturada (o legado Java devolve linhas brutas em `rule`) e `DELETE /api/v1/networks/{name}` e `DELETE /api/v1/storage-pools/{name}` removem recursos que o driver criou com confirmação, auditoria dupla e o allowlist SQL ampliado em manager-role.sql (`pool.delete`, `switch.delete` e o resultado `deleted`). Pools com dados sobrevivem à remoção e uplinks nunca são tocados. O socket privado do driver passou a transportar `<verb> <kind> <name>` e o Engine recusa qualquer outro formato, incluindo o protocolo antigo de dois tokens.
- A matriz de perfis recomendada em appliances.md foi implementada na CLI (OpenVCP/ovc 24824cf, pin em f09202c com patch e trinta hashes conferidos na reconstrução offline local): `openvcp`, `openccp`, `openvcp-backup` e `openvcp-observability` são reconhecidos nas formas citada e não citada; IDs duplicados ou desconhecidos são recusados. OpenCCP responde `NOT_IMPLEMENTED` nos namespaces planejados até o v0.1.0 (Cloud Foundation) e recusa comandos cruzados (`login`, `tui`, `nodes`, `ns`, `metrics`). Observabilidade nega até o appliance existir. `version`, `hw`, `sys hostname` e `sys uptime` seguem liberados nos quatro perfis e a invocação direta do binário fora do appliance continua recusada.
- Laboratório somente de leitura em 20/12/2026: as VMs 2091, 2092 e 2093 foram confirmadas paradas por `qm status` antes dos incrementos. Nenhum disco foi tocado, nenhuma instalação iniciada e as demais VMs do host não foram consultadas além da listagem.
- Validações locais: cargo fmt, clippy e 18 testes Rust sem a feature lxc; gofmt, go vet e go test com loopback nos dois repositórios; builds com CGO_ENABLED=0 do session-probe e da CLI reconstruída pelo patch; OpenAPI com quinze caminhos e doze schemas carregado com PyYAML. CI e boot com as novas rotas e a remoção seguem pendentes.
- As mutações de rede além da remoção (MTU, estado de interface, uplink) continuam bloqueadas até paridade. A persistência das reservas de cluster exige migração, auditoria e reconciliação antes de autorizar execução: o desenho é o próximo incremento. Validar campos de dispositivos reais na API instalada depende de autorização de laboratório.

## 2026-12-20: Reservas de cluster duráveis

- A migration V23 acrescenta a tabela cluster_reservation ao schema nativo e o README de migrations registra a sexta versão concatenada pelo build Alpine e o caráter aditivo para o legado. As funções SQL openvcp_cluster_reserve e openvcp_cluster_release seguem o padrão do openvcp_driver_event: SECURITY DEFINER, search_path fixo, limites reimpsutos na própria função e REVOKE de PUBLIC. O papel openvcp ganha apenas SELECT na tabela e EXECUTE das duas funções. O /health/ready passa a validar a tabela no mesmo probe das demais.
- O planner passou a expor Reservation, ReservationStore, UseStore e Restore. Reserve grava antes de entregar a proposta (gravação falha falha a reserva) e Release remove o registro durável antes de soltar a cópia em memória; remoção falha mantém a reserva, porque superestimar alocação é mais seguro que dividir capacidade. Restore no arranque ignora nós fora da matrícula, chaves inválidas e recursos zerados, preservando as linhas para revisão. O Manager adapta reservationStore sobre o postgres.Store e falha o arranque com listener de cluster se o Restore falhar.
- Testes: falso store cobre gravação falha, replay idempotente, conflito de payload, release duplo e remoção falha; Restore cobre nó fantasma, chave vazia, tipo inválido, recursos zerados, erro de carga e store ausente. O teste de integração PostgreSQL executa round-trip real, replay, conflito, tipo inválido, release e reconsulta: só roda no CI com socket descartável, como os demais.
- Local: gofmt, go vet e go test com loopback passaram; as reservas de teste do planner rodam sem PostgreSQL. A integração SQL, o schema com V23 e o boot com Restore dependem da CI Alpine. Mutações de workload continuam bloqueadas: reservas duráveis não autorizam execução.

## 2026-12-20 — Contrato OpenCCP v0

- O primeiro marco do v0.1.0 (Cloud Foundation) foi registrado no OpenVCP/openccp (31cc4e1): o contrato v0 da API está congelado em api/openapi/v1.yaml — catorze caminhos cobrindo auth, ccp/status, clusters com capacidade descoberta, orgs, pvdcs, vdcs e o envelope de histórico no padrão do OpenVCP — e o contrato de integração OpenCCP↔OpenVCP em docs/integracao-openvcp.md. O esqueleto do openccp-manager escuta em loopback 8083 e responde 501 NOT_IMPLEMENTED explícito em todos os endpoints de tenant, com health vivo e sem fabricar qualquer recurso.
- Três testes de contrato, gofmt, go vet, build e a leitura PyYAML passaram localmente; a CI do repositório é nova e o smoke ao vivo confirmou 501 com envelope e rota explícita, além de 404 para caminhos desconhecidos.
- O contrato de integração registra as dependências antes de expor tenants: GPUs e alta disponibilidade que o OpenVCP ainda não inventaria são reportadas nulas ou falsas; as mutações de cargas via Manager (marco da camada de computação) são pré-requisito do catálogo IaaS; identidade de serviço e mTLS privado ficam em aberto. Os namespaces ovc pool e ovc quota mapeiam recursos de VDC e PVDC; provider/region/zone e iam/role/policy ficam para o próximo incremento de contrato. Nenhuma caixa de roadmap foi marcada: o esqueleto foi apenas testado em unidade.
