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
