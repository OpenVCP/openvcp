# OpenVCP OS e os três appliances

Análise de 20/12/2026 sobre a definição oficial em `pt/appliance.md`, revisão do appliance `85cf59e` e checkout local. O arquivo de requisitos foi lido localmente. Esta análise substitui a restrição anterior da CLI a dois produtos no planejamento. Os binários publicados ainda aceitam dois perfis.

## Contrato de produto

OpenVCP OS é o sistema operacional comum. A base definida é Alpine Linux x86_64, musl, OpenRC e APK, com OpenVCP Kernel baseado em Linux LTS. Cada instalação precisa declarar um perfil explícito e reconhecer apenas os serviços e comandos desse perfil. A console textual usa `ovc` e a interface de terminal nativa se chama VCPUI.

| Produto | Responsabilidade | Situação verificada |
|---|---|---|
| OpenVCP | Compute com máquinas e contêineres | PARTIAL. Engine Rust com operações locais, Manager e agente Go. Dois boots UEFI em laboratório com autenticação, auditoria e identidade persistentes. Falta controle integral pelo console instalado e validação entre hosts. |
| OpenVCP Backup | Proteção de dados e recuperação de desastre | PARTIAL. O repositório de Backup contém os-release, revisão e preparação da CLI. A operação bk storage consulta capacidade. Ciclo de cópia, verificação, restauração e recuperação isolada ainda sem prova no appliance. |
| OpenVCP Observability | Observabilidade de Compute e Backup | PARTIAL para o serviço e NOT_IMPLEMENTED para o appliance dedicado no escopo inspecionado. A API Go consulta VictoriaMetrics. CreateAlert, UpdateAlert e DeleteAlert em observability/api/internal/handler/metrics.go retornam 501. |
| VCPUI | TUI nativa por perfil | NOT_IMPLEMENTED. O prompt atual é textual. Os tokens Mineral Iris existem em frontend/openvcp-ui/src/theme/index.css. |
| Hardening integral | Reduzir a superfície de administração dos três produtos | UNVERIFIED. Os testes de autenticação e isolamento de laboratório cobrem só parte dos requisitos. |

## Console e segurança

A interpretação operacional de “somente ovc” é restringir os canais de administração do usuário. OpenRC, o kernel e os processos internos continuam precisando de executáveis do sistema. O Alpine usa /bin/sh nos scripts atuais. A exigência de console restrita não demanda instalar Bash. Proponho abrir VCPUI por `ovc tui`, compartilhando autenticação, autorização e clientes com os comandos. A escolha desse subcomando é uma proposta.

- O detector em OpenVCP/ovc, internal/appliance/profile.go, só conhece openvcp e openvcp-backup. Em cmd/ovc/main.go existe tratamento específico de Backup e o fluxo restante atende Compute. Incluir um terceiro ID sem despacho explícito daria acesso indevido ao conjunto de comandos de Compute. Criar uma lista por perfil, negar perfis desconhecidos e testar também a invocação direta do binário.
- A identificação via os-release seleciona a interface. Autorizar operações no serviço que detém o privilégio. Não entregar root ao terminal, nem usar setuid na CLI. Restringir console serial, terminais locais e eventuais canais remotos. Verificar interrupção, encerramento, expiração, argumentos e tentativas de executar um shell.
- O init instalado em os/alpine/standalone/init-standalone usa uma conta dedicada e uma lista de comandos em shell. O console aceita consultas e autenticação. O desligamento usa o sucesso de uma consulta administrativa a hosts. Implementar autorização própria, confirmação e auditoria para poweroff. mc e ct existem no binário e nos testes de laboratório, mas permanecem fora do menu instalado. Liberá-los após integrar o serviço privilegiado com autorização e auditoria por operação.
- Hoje o perfil instalado usa loopback, autoridades certificadoras locais e volume ext4 sem criptografia. A cadeia de boot assinada, rotação e recuperação de credenciais, atualização com reversão e segurança da mídia ainda exigem trabalho. A identidade de produto em os-release mostra Openvcp. Distinguir o nome oficial OpenVCP OS, o produto e o identificador estável sem quebrar a detecção.
- A VCPUI deve apresentar apenas capacidades reais, com navegação por teclado, estados textuais além das cores e alternativa para terminais sem cor. Separar telas de workloads, recuperação e telemetria. Não duplicar execução privilegiada em cada TUI.

## Java e Incus

**Bloqueada a retirada do legado.** A arquitetura de trabalho permanece Go para Manager, agente e CLI e Rust para Engine e drivers. O pedido de avaliar a migração para Rust não define uma substituição dos componentes Go já testados. A separação é compatível com eliminar Java em etapas.

O levantamento de fontes excluiu dependências vendorizadas e saídas geradas. No repositório principal há 102 fontes Java rastreadas, 15 POMs e 22 migrations SQL. O checkout soma 112 fontes Java com dez arquivos locais adicionais, incluindo nove controllers. As anotações indicam 46 controllers REST e 218 operações declaradas (97 GET, 66 POST, 34 DELETE, 20 PUT e 1 PATCH). Há referências textuais ao Incus em 31 fontes Java locais. No repositório de Backup existem ainda oito arquivos Java em legacy, que podem coincidir com o legado principal.

Ver o [inventário por controller](inventario.md) e a [auditoria inicial](auditoria.md) para a linha de base histórica. A contagem de anotações não representa APIs funcionais. O código Go em control-plane/openvcp-api/api.go expõe login, hosts, tarefas, estatísticas, eventos, auditoria e nós. Seis pares de método e caminho coincidem com o inventário Java. A rota de nós descreve o novo cluster. Compatibilidade de DTOs, erros, autorização e efeitos precisa de testes independentes. O Engine local não substitui automaticamente os contratos REST e WebSocket.

| Grupo | Evidência necessária antes da retirada |
|---|---|
| Identidade, usuários, chaves, grupos e tenants | Troca e recuperação de senha, autorização por recurso e tenant, revogação, migração de identidades e testes negativos |
| Hosts, cluster, zonas, VDCs, quotas e pools | Escrita auditada, reservas reais, concorrência, reconciliação e falhas entre nós |
| Computação, instâncias, imagens, templates e snapshots | Contratos REST, operações duráveis, drivers nativos e console WebSocket autorizada |
| Rede, IPAM, rotas, firewall, volumes, storage e SO | Drivers com capacidades verificadas, isolamento e reversão no Alpine |
| Backup, observabilidade, integrações e Kubernetes | Recuperação isolada, alertas reais e decisão explícita sobre cada integração sem paridade |
| Dados e build | Preservar histórico Flyway e dados. Desacoplar o SQL do diretório Java, validar atualização e restauração, substituir Maven e artefatos de release após a regressão |

O Dockerfile nativo não instala uma JVM. O workflow native.yml ainda lê V1, V4, V5, V8 e V10 da árvore backend e usa um arquivo de papel PostgreSQL de tests/alpine. A CI legada executa Maven. O bootstrap cria um banco novo. Não há evidência de atualização segura de um banco existente com as 22 migrations.

## Ordem recomendada

1. Criar uma matriz de perfis da ovc com recusa por padrão. Cobrir os três IDs, comandos cruzados e identidade OpenVCP OS. Separar o console restrito do PID 1.
2. Integrar VCPUI e o controle autorizado de mc e ct. Testar todas as entradas locais e impedir saída para shell. Gerar os três perfis a partir da mesma base mínima com serviços específicos.
3. Validar o ciclo de recuperação no Backup e a telemetria conjunta em Observability. Homologar os três produtos com persistência e isolamento reais.
4. Manter o inventário Java por contrato, registrar paridade ou retirada explicitamente aprovada e provar migração dos dados, regressão do frontend, segurança e rollback. Só então emitir o sinal de migração definitiva. Nenhum sinal foi emitido nesta etapa.

## Atualização após a integração HCI

A partir de e1217f9 a CI do appliance lê as cinco versões de SQL em [migrations](../../migrations/README.md) e o papel local em os/alpine/standalone/manager-role.sql. A referência anterior à árvore Java descreve a situação em 85cf59e. O Maven permanece somente no caminho de compatibilidade do backend anterior.

A partir de 12d1be2 o Manager Go entrega `GET /api/v1/disks` e `GET /api/v1/disks/{device}` para ADMIN. A execução local usa o comando fixo `openvcp-engine disks`. O módulo Rust lê a saída JSON do util-linux com argumentos fixos. A API seleciona um nome ou kname na árvore retornada, sem passar a entrada do cliente ao processo. O resumo soma apenas entradas de nível superior, excluindo loop e unidades ópticas. O total não indica espaço livre. Alguns metadados podem estar indisponíveis para o usuário sem privilégios.

A CLI consulta diretamente os metadados locais do sysfs. Seu inventário simples inclui dispositivos virtuais e não equivale à lista filtrada da API. Nenhuma das consultas classifica discos como seguros para uso por OSD. Os métodos de gravação do DiskController local, como formatação e remoção de assinaturas, continuam fora do Engine. O controller está fora do índice Git e foi preservado.

Na mesma sequência o Manager Go passou a entregar `GET /api/v1/networks/{name}` e `GET /api/v1/storage-pools/{name}` para ADMIN, filtrando o inventário do Engine sem repassar o nome do cliente ao processo, e o OpenAPI documenta as sete rotas de fabric com os schemas Network, NetworkInterface, StoragePool e FabricCreateResult. As mutações do NetworkController Java — MTU, estado de interface, rotas, bond e remoção — continuam no legado até paridade e autorização nativas. O OpenCCP, quarto appliance de cloud e multi-tenancy, está registrado no roadmap da organização e no repositório OpenVCP/openccp e consome estas camadas por contrato; nenhum tenant existe fora dele.

O contrato de fabric passou a incluir `GET /api/v1/networks/routes` em forma nativa estruturada — o legado Java devolve linhas brutas em `rule` — e `DELETE /api/v1/networks/{name}` e `DELETE /api/v1/storage-pools/{name}` com confirmação, auditoria dupla e allowlist ampliado em manager-role.sql (`pool.delete`, `switch.delete` e o resultado `deleted`). A remoção só apaga registros que o driver criou: pools com dados sobrevivem e uplinks nunca são tocados. O socket privado do driver passou a transportar `<verb> <kind> <name>` e o Engine recusa qualquer outro formato. MTU, estado de interface e uplink continuam bloqueados até paridade.

A CLI `ovc` reconhece os quatro IDs do ecossistema (`openvcp`, `openccp`, `openvcp-backup`, `openvcp-observability`) com recusa por padrão: OpenCCP responde `NOT_IMPLEMENTED` nos namespaces planejados até o v0.1.0 e comandos cruzados recebem recusa explícita; Observabilidade nega até o appliance existir. Este item cumpre o primeiro passo da ordem recomendada de redução da superfície de administração.
