# OpenVCP Manager · validação paralela

O processo Go serve POST /api/v1/auth/login e GET de hosts, tasks, tasks/statistics, events e audit sob /api/v1 em 127.0.0.1:8082. O roteamento público continua no Java. O processo não executa migrations. Para testar em Alpine x86_64 use Go 1.26, PostgreSQL isolado com o esquema Flyway atual e usuário de banco com SELECT limitado às colunas usadas por internal/postgres.

Configure OPENVCP_DATABASE_URL com o socket PostgreSQL local ou endpoint único com sslmode=verify-full. Para conexão local pode-se usar `host=/run/postgresql dbname=openvcp user=openvcp` com autenticação peer. OPENVCP_JWT_SECRET_FILE aponta para arquivo privado legível pelo usuário do serviço, com a chave UTF-8 sem quebra de linha e ao menos 32 bytes aleatórios. Usar chaves descartáveis e contas de teste no laboratório. Sem senha inicial fixa. Não colocar segredos no repositório.

```sh
cd control-plane
go test ./...
go vet ./...
go build -o /tmp/openvcp-manager ./openvcp-manager
/tmp/openvcp-manager
```

JWT de 15 minutos com sub, roles, iat, exp e uid. O algoritmo segue o comprimento da chave do JJWT. Tokens legados sem uid continuam sujeitos à consulta de conta e papel. A rotação de chave invalida as sessões. Validar tokens emitidos pelo próprio Java antes da troca. Exigir proteção TLS e limitação de tentativas no proxy antes de qualquer exposição.

Sem associação de hosts a tenants, apenas ADMIN global pode listar. Não há cadastro automático em GET. A resposta usa o último inventário persistido com live=false e engineStatus=unknown. Sem credenciais ou URLs do driver. O teste de integração só roda com OPENVCP_TEST_SOCKET definido pela CI em cluster novo. Não usar essa variável com bancos persistentes.

As rotas de histórico exigem ADMIN e leem task, event e audit_log das migrations V4 e V5. O limite aceito é de 1 a 500, com 50 tarefas e 100 eventos ou registros de auditoria por padrão. O campo successRate preserva a contagem da API v1. A agregação usa o fuso do PostgreSQL. Não há escrita de tarefas ou novos registros de auditoria nessa etapa.

## OpenRC no Alpine

Arquivos de homologação em os/alpine/openrc. O arquivo .initd corresponde a /etc/init.d/openvcp-manager (0755) e .confd a /etc/conf.d/openvcp-manager (0640). Ambos devem pertencer ao root, sem escrita pelo serviço. O executável fica em /usr/sbin/openvcp-manager, root:root 0755. Criar conta de sistema openvcp e grupo homônimo sem privilégios de login. Manter /etc/openvcp/manager.jwt fora do Git, legível apenas pelo root e grupo dedicado (0640). Validar o diretório do socket e a regra peer locais. O SQL de tests/alpine é exclusivo da CI.

GET /health/live sinaliza processo ativo. GET /health/ready retorna 503 se a consulta de validação de esquema e acesso ao PostgreSQL falhar. Manter ambos em loopback. Na inicialização com banco indisponível o processo encerra com erro. O stop permite até 12 segundos para terminar requisições. A CI inicia o processo diretamente como openvcp, sem testar a sequência de boot do OpenRC.

## Heartbeat de computes

O listener gRPC é opcional e fica desligado com OPENVCP_CLUSTER_LISTEN vazio. A API HTTP continua em loopback. Compilar o cliente com `go build -o /tmp/openvcp-agent-native ./cmd/openvcp-agent` dentro de control-plane. O nome de instalação evita substituir o agente Incus durante a transição. Modelos OpenRC em os/alpine/openrc.

1. No Manager, configurar OPENVCP_CLUSTER_LISTEN com IP de gestão local explícito e porta. Usar OPENVCP_CLUSTER_ENROLLMENT para apontar para um arquivo JSON de propriedade do root, sem escrita pelo processo. O formato é um array de objetos com campos uri (URI SPIFFE única do certificado) e id (identificador estável único do compute). Não cadastrar um node sem verificar a identidade. Arquivo vazio ou repetição de identidade impede a inicialização.
2. Nos dois perfis, OPENVCP_CLUSTER_CERT e OPENVCP_CLUSTER_KEY apontam para certificado e chave PEM locais. OPENVCP_CLUSTER_CA contém a CA dedicada dos pares. O certificado de servidor precisa de SAN DNS ou IP compatível com OPENVCP_MANAGER_ADDRESS (host e porta). Cada cliente precisa de certificado próprio com uso clientAuth e exatamente um URI SAN cadastrado. Manter chaves privadas fora do repositório, sem leitura por outras contas. Reiniciar o serviço correspondente ao trocar certificados ou cadastro.
3. No compute, usar a conta sem privilégios openvcp-agent. Provisionar OPENVCP_AGENT_STATE como diretório persistente privado 0700 dessa conta e OPENVCP_STORAGE_PATH no armazenamento medido. O contador salvo antes de cada envio evita reuso após reinício. Se a gravação ou o lock falhar, corrigir o diretório antes de reiniciar. Nunca compartilhar o diretório entre nodes.
4. Verificar GET /api/v1/cluster/nodes com ADMIN. Sem listener, a resposta é 503. Cada node começa OFFLINE. O envio ocorre a cada 10 segundos. Com duas janelas perdidas o estado é DEGRADED, com três é OFFLINE. Um retry idêntico não renova a presença. Leituras de Linux incompletas também degradam o node. O último heartbeat continua em memória.

## Reservas duráveis de cluster

As reservas pendentes são gravadas na tabela `cluster_reservation` (migration V23) através das funções SQL `openvcp_cluster_reserve` e `openvcp_cluster_release`, que reimpõem os limites do escalonador: tipo `lxc` ou `qemu`, recursos positivos e chave de 1 a 128 caracteres. O Manager é o único escritor; não há escrita direta de tabela pelo papel `openvcp`. No arranque com listener de cluster, o Manager recarrega as reservas (`Restore`) antes de servir tráfego — linhas com nó fora da matrícula, chave inválida ou recursos zerados são ignoradas e permanecem para revisão. Uma gravação falha faz a reserva falhar (fail closed); uma remoção falha mantém a reserva em memória, porque superestimar alocação é mais seguro que dividir capacidade. Reservas persistidas ainda não autorizam execução de cargas: mutações continuam bloqueadas até paridade, autorização própria e reconciliação com o estado real dos workloads. O último heartbeat não é persistido; após reinício os nodes voltam OFFLINE até o primeiro heartbeat fresco.

O agente informa CPUs visíveis, MemAvailable e espaço disponível ao usuário via statfs, e verifica acesso à API KVM 12 e ao executável de virtualização com as permissões do agente. LXC continua sem anúncio automático. Acesso a KVM não comprova a execução de uma VM. O scheduler exige capacidades e recursos alocáveis declarados separadamente. Os valores observados não são garantia de capacidade numa VM ou num cgroup limitado. Nenhuma ação de workload é exposta por este RPC.

O contrato está em api/proto/cluster/v1/heartbeat.proto. A partir da raiz, com protoc, protoc-gen-go v1.36.12 e protoc-gen-go-grpc v1.6.2 no PATH, regenerar e testar com os comandos abaixo.

```sh
module=github.com/OpenVCP/openvcp/control-plane
protoc -Iapi/proto --go_out=control-plane --go_opt=module=$module \
  --go-grpc_out=control-plane --go-grpc_opt=module=$module cluster/v1/heartbeat.proto
cd control-plane
OPENVCP_TEST_LOOPBACK=1 go test ./...
```

### Console durante a transição

Com VITE_NATIVE_CLUSTER=true, a página Clusters exibe o inventário dos computes matriculados. A flag fica desativada por padrão. O proxy de desenvolvimento do Vite envia apenas /api/v1/cluster/nodes ao Manager Go, mantendo o cadastro de clusters e a autenticação no legado. Usar VITE_API_URL relativo e o mesmo domínio autorizado em laboratório. O Manager precisa validar os tokens dessa sessão com a mesma chave forte e base de identidades. Em produção o proxy HTTPS deve rotear o mesmo caminho explicitamente. Não encaminhar a porta gRPC ao navegador.

As medições são atualizadas a cada 10 segundos. Ausência de permissão, falha da API e inventário vazio têm mensagens distintas. A tabela não exibe contadores para estados diferentes de ONLINE. O Manager não aparece como compute automaticamente.
