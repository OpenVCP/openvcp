# OpenVCP 2.0 · Fase 0 · 19/12/2026

## Escopo e base

A árvore em /opt/openvcp começou em main, 471296f, igual ao origin/main local e ao HEAD e main consultados por git ls-remote em github.com/rsdenck/openvcp. A branch refactor/openvcp-v2 não existia localmente nem na consulta remota. Criada localmente na mesma base. Histórico recente de documentação, inventário, persistência e navegação Kubernetes (471296f, 70e1d56, e33c53d, 8be8b63, 9b1de88).

Índice inicialmente vazio de alterações. Preservados 14 modificados (gateway, HostController, NetworkController, IncusClient, sete arquivos React, dois fontes Go e binário de observabilidade) e 11 não rastreados (projeto.md, OsCommandRunner e nove controllers). A compilação de um checkout limpo pode diferir. Separar a revisão local antes de portar as operações administrativas.

Sem AGENTS.md encontrado. README, projeto.md, session.md, Makefile, CONTRIBUTING, SECURITY e áreas docs/00, 01, 02, 08 a 11, 18 e branding foram usados como contexto. session.md contém referência de sessão. A proposta histórica de nova VM em projeto.md não se aplica às três VMs existentes. ADRs 0001 e 0002 descrevem o legado. O conteúdo da conversa externa Virtualizador ficou indisponível. Análise estática por inventário e inspeção dirigida, sem revisão linha a linha, varredura de segredos, execução de serviços ou acesso ao PostgreSQL.

## Estado funcional

[Inventário de rotas, módulos, classes, dependências, referências Incus e SQL](inventario.md). Encontrados 46 controllers REST, dos quais nove locais, 218 anotações de operação e 221 pares distintos de verbo e caminho contando aliases. Não há contrato OpenAPI versionado identificado. Springdoc e geração no package.json precisam de comparação com o servidor.

IMPLEMENTED indica fluxo identificável no fonte. PARTIAL indica cobertura incompleta. BROKEN indica falha verificável no fonte. NOT_IMPLEMENTED indica ausência no escopo pesquisado. UNVERIFIED exige prova externa. DEPRECATED fica reservado a descontinuações formais. Nenhuma classificação estática certifica produção.

| Área | Estado | Evidência e limite |
|---|---|---|
| Login, troca de senha, JWT | IMPLEMENTED | AuthController verifica conta, senha e rejeições. JwtAuthenticationFilter processa Bearer. Testar expiração e revogação. |
| RBAC, grupos, chaves, tenants | PARTIAL | User, Role, ApiKey e Tenant com persistência. Regra geral authenticated no gateway, sem @PreAuthorize localizado. Validar escopo por objeto e VDC. |
| Console xterm e WebSocket | BROKEN | OpenVcpManagerApplication permite /ws/**, WebSocketConfig aceita qualquer origem e ConsoleWebSocketHandler abre a console Incus sem verificação de identidade visível. Bloquear exposição até testar autenticação, origem, permissão e posse. |
| Dashboard e navegação | PARTIAL | DashboardController consulta Incus com stats públicos. React 18, Router, Ant Design 5, Axios com interceptores e base /api/v1. Tema escuro azul com literais. Auditar fallbacks e distinguir indisponível de zero. |
| PostgreSQL | IMPLEMENTED | JPA com ddl-auto validate, Flyway V1 a V22 e repositories. Banco instalado, histórico, checksums e dados UNVERIFIED. |
| Hosts, zonas, datacenters e clusters | PARTIAL | Controllers e entidades de inventário. Sem prova de adesão mTLS, heartbeat ou fencing. |
| VDC, quotas, compute, memória, pools | PARTIAL | VdcResourceController opera projetos Incus, V13 registra uso. Validar concorrência e limites entre tenants. |
| Instâncias, imagens, templates, perfis e snapshots | IMPLEMENTED | InstanceController, TemplateController e SnapshotController acessam /1.0 e operações assíncronas. Validar por tipo de workload. |
| Pools e volumes | PARTIAL | StoragePoolController e VolumeController delegam ao Incus. Ceph, ZFS, discos e mounts locais pendentes de revisão. |
| Redes, IP, firewall e roteamento | PARTIAL | NetworkController usa Incus. FirewallController aplica nftables e RoutingController executa comandos locais. Isolar do host de gestão. |
| Administração do SO | PARTIAL | ServicesController chama systemctl. Fontes locais de usuários, pacotes, logs, sistema e agendamentos usam execução local. Não publicar sem autorização por ação. |
| Tasks, eventos, logs e auditoria | PARTIAL | Tabelas, listagem, estatísticas e ResourceAuditService. Não demonstram fila durável, repetição segura ou cobertura de cada mutação. |
| Kubernetes | PARTIAL | V22 e provisionamento K3s via exec, upload, bash e systemctl em KubernetesProvisioningService. Sem homologação Alpine. |
| Backup e recuperação | PARTIAL | BackupScheduler consulta políticas, OpenVcpBackupEngine usa Incus, cp e tar e implementa restore. PbsClient consulta versão e datastores. Restore completo e DR UNVERIFIED. |
| Segurança PBS | BROKEN | PbsClient usa trustAllContext e aceita qualquer hostname. Exigir CA confiável e teste de certificado inválido. |
| Agente Go | IMPLEMENTED | cmd/agent, collector, prom e otel coletam via socket Incus, expõem saúde e Prometheus e exportam OTLP/HTTP. Sem prova de controle mTLS. |
| Observabilidade | PARTIAL | API Gin separada consulta VictoriaMetrics. Middleware JWT e observability.view. Grupos metrics, instances, repositories e alerts sob /api/v1. POST de alertas devolve 501. Validar sobreposição com Java, Grafana e entrega OTLP. |
| Scheduler de workloads, reconciler, Engine Rust, drivers nativos e OS | NOT_IMPLEMENTED | Módulos Maven sem fontes próprias para scheduler e reconciler. Sem workspace Rust ou contrato proto localizado. |
| CLI e Terraform | NOT_IMPLEMENTED | Somente go.mod rastreado em cada árvore. |
| CI e release | PARTIAL | ci.yml chama Maven, pnpm e Go. release.yml prevê artefatos e publicação. Makefile mascara erros de lint com true. Sem suites Java, Go ou React rastreadas identificadas. Cobertura desconhecida. |

### Riscos que precedem o corte

A V2 do Flyway documenta credencial inicial fixa. Verificar rotação em ambiente autorizado sem reproduzir valores ou editar migrations aplicadas. V10 e V18 exigem revisão do armazenamento de segredos. Restringir dashboard e console, corrigir confiança PBS e testar negações antes da exposição. Não transportar para o Manager Go os comandos privilegiados locais. Sem análise dinâmica de uso, módulos vazios e handlers de alertas sem rota são candidatos a revisão, sem autorização de remoção.

### Limites do Incus

Java 21, Spring Boot 3.3.2 e Flyway 10.17.0. IncusClient concentra HTTP, certificado de cliente, pinning, espera de operações, arquivos e exec. Console usa WebSockets de dados e controle. Há referências também em entidades, repositories, auditoria, backup e Kubernetes. O agente Go 1.25.6 importa github.com/lxc/incus/v6 v6.23.0, usa /var/lib/incus/unix.socket e expõe tipos do SDK em snapshots de servidor, instâncias, pools, volumes, redes e imagens. Converter na borda antes de substituir coletores. Revisar nomenclatura em InstanceCreateModal, Images, Templates e Vdcs. Separar scripts bootstrap, dev-environment e install, configuração do gateway e compose de observabilidade do bootstrap Alpine. Não executar instaladores legados no Proxmox.

## Infraestrutura de desenvolvimento

Diagnóstico de leitura com pveversion, uname, lscpu, free, /proc/modules, sysfs, qm list/config, pvesm status, ip, lsblk e qemu-img info. O sandbox ocultava /dev/kvm e bloqueava IPC e Netlink. Confirmados no host ve-one com acesso de diagnóstico.

- PVE 8.2.2, kernel 6.8.4-2-pve x86_64, 8 CPUs lógicas Intel VT-x, kvm e kvm_intel carregados, nested Y e /dev/kvm root:kvm. Carga 2,74 / 2,55 / 2,54 no instante observado. Sem garantia de capacidade dedicada.
- 39 GiB RAM, 14 GiB disponíveis e 5,4 GiB de swap em uso. As três VMs somam 24.192 MiB e 8 vCPUs. Déficit potencial de cerca de 9,6 GiB antes do overhead se toda a memória configurada for usada. Planejar janela e margem para o PVE e os demais hóspedes antes de ligar o conjunto.
- enp0s31f6, vmbr0, vmbr1 e vmbr2 UP. vmbr3 e vmbr4 UNKNOWN. IPv4 de gestão observado em vmbr0. Subinterfaces vmbr1 com IDs 10, 30, 40, 50, 60, 70, 80, 90, 100 a 230 em passos de 10 e 290. Não inferir isolamento, trunk ou conectividade a partir de nomes.
- Discos visíveis de 465,8 GiB e dois de 931,5 GiB. Storages ativos e livres aproximados em GiB conforme pvesm, DATA01-VMs 383, ISO 383, PBS 610, local 13,6 e local-lvm 85,6. DATA01-VMs e ISO compartilham a árvore DATA01, não somar. Alerta thin preexistente sobre vm-950-disk-0 fora do escopo, sem intervenção.
- Diretórios ISO e local incluem Rocky, Ubuntu e outras mídias. Nenhuma ISO Alpine identificada por nome. Não baixar ou anexar antes de definir versão, origem e verificação de integridade.

### VMs desligadas

**Rocky Linux 10.2 (Red Quartz) nos três discos de boot.** Confirmado individualmente em 2091, 2092 e 2093 por virt-cat em leitura isolada de /etc/os-release, com TCG e verificação prévia de estado stopped. Isso não confirma que o boot completa. Migrar para Alpine exige autorização específica e preservação dos dados.

Todas com um socket, CPU host, guest agent habilitado na configuração, tipo l26, boot scsi0, VirtIO SCSI PCI, mídia NoCloud ide2 e NICs VirtIO em vmbr1 VLAN 10. Gateway declarado 10.124.10.1. Os endereços são intenção cloud-init. SSH, IP efetivo, serviços, agente em execução, virtualização dentro dos guests e persistência de rede permanecem UNVERIFIED.

| VM | Papel | vCPU / MiB | IP previsto | NICs | Discos em DATA01-VMs |
|---|---|---|---|---|---|
| 2091 OPEN | Manager | 4 / 16000 | 10.124.10.50/24 | 6 | scsi0 QCOW2 100 GiB, 44,3 GiB alocados. scsi1 e scsi2 QCOW2 de 50 GiB cada, marcados SSD |
| 2092 OPEN-01 | Compute | 2 / 4096 | 10.124.10.51/24 | 1 | scsi0 RAW SSD discard, 10 GiB no qm, 25 GiB virtuais e 2,82 GiB alocados |
| 2093 OPEN-02 | Compute | 2 / 4096 | 10.124.10.52/24 | 1 | scsi0 RAW SSD discard, 10 GiB no qm, 25 GiB virtuais e 2,75 GiB alocados |

Em 2026-12-20, nova leitura de `qm config` e `qm status` confirmou as três VMs desligadas, boot em scsi0, CPU host, discos configurados e interfaces da tabela. A função de cada uma das seis interfaces de OPEN continua sem confirmação. Não atribuir gerenciamento pela ordem das NICs. A identificação do sistema operacional e os tamanhos internos acima vêm da inspeção anterior. Esta verificação não acessou os discos.

Não inferir espaço livre no guest pela alocação. Conferir partições, conteúdo dos discos secundários, histórico de backup e plano de restauração antes de qualquer mudança. Não reduzir imagens para conciliar metadados.

## Decisão arquitetural e sequência

**Alpine Linux x86_64 desde o primeiro build da v2** para desenvolvimento, testes, homologação e distribuição. A ISO OpenVCP própria depende da prova funcional de liblxc e QEMU/KVM. A identidade OpenVCP abrange a entrada e o menu de boot, mensagens de inicialização, console, login, identificação da distribuição e recuperação. Preservar identificação técnica da base Alpine, procedência e licenças. Validar BIOS e UEFI em laboratório antes de alterar bootloader. Nenhuma alteração no boot do ve-one.

1. **Fundação Alpine e contratos.** Selecionar release suportada e fixar repositórios APK. Em ambiente Alpine descartável, validar musl, compilação Go e Rust, headers e vínculo liblxc, QEMU, OVMF, nftables, iproute2, PostgreSQL e OpenRC. Conferir cgroups v2, namespaces, subuids/subgids e KVM nos computes autorizados. Usar kernel padrão. Substituir dependências systemctl de HostController, ServicesController, RoutingController e instaladores. Separar requisitos das imagens K3s. Manter Java isolado para comparação. Criar testes para login, negação, hosts, erros, paginação e console com transporte Incus simulado apenas nos testes. Derivar OpenAPI desses contratos e proto de inventário e heartbeat. Centralizar Mineral Iris no tema React existente, validar contraste, estados vazios e dados reais.
2. **Manager Go modular.** openvcp-manager reúne api, auth, cluster, scheduler e reconciler. Migrar primeiro leitura de hosts com JWT e RBAC por tenant, depois inventário, tasks, eventos, quotas e mutações. Validar PostgreSQL em cópia isolada com Flyway como autoridade inicial. Comparar JSON, erros e permissões com Java e React. Um único escritor por operação. Reverter roteamento ao Java em regressão, sem duplicar comandos já aceitos.
3. **Engine Rust e agente.** openvcp-engine reúne runtime, vmm, storage, network e security. Interface de workload por capacidades e identificador estável. IncusDriver temporário encapsula o legado. LxcDriver usa liblxc com containers não privilegiados. QemuDriver gerencia processos e QMP. Sem shell arbitrário. Agente Go mantém telemetria e substitui SDK por /proc, /sys, cgroups e métricas do Engine. Evitar dois donos do ciclo de vida.
4. **Cluster.** Após autorização, preparar OPEN com PostgreSQL, API e UI e os dois computes com Engine e agente. Exigir DNS ou endereços estáveis validados, relógios sincronizados, CA, certificados por node, rotação, regras mínimas de rede e reserva de disco e RAM. mTLS Manager-Engine, registro idempotente, heartbeat, ONLINE/OFFLINE/DEGRADED/MAINTENANCE, reserva transacional e reconciliação. Sem HA com um Manager. Validar criação, start e stop de LXC e VM, falhas, auditoria e métricas reais antes da promoção.
5. **Infraestrutura e distribuição.** Directory primeiro, depois LVM-thin, NFS, ZFS e Ceph conforme testes APK e capacidades. Bridge, veth, TAP, VLAN e nftables confinados aos computes. Validar snapshot, backup e restore isolado. Só então ISO, instalador e atualizações assinadas. Remover Java e Incus por domínio após paridade, rollback testado e regressão. Release depende de CI Alpine, testes de contrato, migrações, E2E, análise de dependências, secrets, SBOM e assinatura.

Proposta confrontada com os pontos de integração do código. Compatibilidade de pacotes, desempenho e execução permanecem UNVERIFIED. O primeiro incremento independente de infraestrutura é congelar os contratos de leitura e segurança em testes isolados. A instalação nas VMs é uma decisão separada.
