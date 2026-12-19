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
