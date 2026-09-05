# TODO O PROJETO SE DARÁ AQUI: /OPT/OPENVCP/
----------------------------------------------------
- ATUE COMO UM TIME DE ENGENHEIROS DE SOFTWARE, INFRAESTRUTURA E ESPECIALISTAS LINUX!
----------------------------------------------------
- LEIA TODO O PROJETO E CONTEXTO
- PLANEJE A MELHOR MANEIRA DE EXECUTAR!
- CRIE UM ROADMAP
- CRIE UM PLANO COMPLETO DE DESENVOLVIMENTO + IMPLEMENTAÇÃO + TESTES UNITÁRIOS!
- CRIE UM PROJETO COMPLETO DE VALIDAÇÃO DE PRODUÇÃO!
- TODO O PROJETO TEM COMO OBJETIVO USAR O INCUS + SPRING BOOT + PostgreSQL
| Banco                      | Responsabilidade                   |
| -------------------------- | ---------------------------------- |
| **PostgreSQL**             | Estado e metadados do **OpenVCP**  |
| **CowsQL/SQLite do Incus** | Estado interno do **Incus**        |
| Redis *(futuro/opcional)*  | Cache, locks e tarefas temporárias |
| Prometheus                 | Métricas                           |
| Loki *(futuro)*            | Logs                               |
----------------------------------------------------
- REGRAS ANTI ERROS:
# ============================================================
# OPENCV — ANTI-MOCK / ANTI-FAKE / ANTI-HALLUCINATION RULE
# ============================================================

# STATUS: OBRIGATÓRIO
# ESCOPO: TODO O PROJETO OPENVCP
# ALVO: OpenCode / AI Coding Agent
#
# REGRA PRINCIPAL:
#
# NUNCA criar código MOCK, FAKE, SIMULADO, INVENTADO,
# PLACEHOLDER ou comportamento fictício para aparentar que
# uma funcionalidade está implementada.
#
# O código produzido DEVE representar comportamento real,
# executável e integrado com as APIs, serviços e componentes
# existentes no OpenVCP.

# ============================================================
# 1. PROIBIDO
# ============================================================

É PROIBIDO criar:

- mock de API para esconder API inexistente;
- dados fake;
- dados simulados;
- números inventados;
- métricas fictícias;
- status fictícios;
- VMs fictícias;
- containers fictícios;
- hosts fictícios;
- clusters fictícios;
- storage fictício;
- networks fictícias;
- usuários fictícios;
- tenants fictícios;
- projetos fictícios;
- jobs fictícios;
- eventos fictícios;
- dashboards alimentados por dados inventados;
- respostas HTTP simuladas;
- objetos hardcoded para aparentar funcionamento;
- arrays estáticos usados como se fossem dados reais;
- endpoints inexistentes;
- chamadas para APIs inventadas;
- respostas inventadas de APIs;
- serviços inexistentes;
- comandos inexistentes;
- parâmetros inexistentes;
- funcionalidades "fake";
- TODO disfarçado como implementação;
- implementação parcial apresentada como completa;
- fallback silencioso para dados fake;
- "temporariamente" usar mock sem autorização explícita.

# ============================================================
# 2. ZERO HARDCODE DE ESTADO REAL
# ============================================================

NÃO fazer:

const vms = [
  {
    id: "vm-001",
    name: "VM01",
    status: "running"
  }
];

se isso estiver sendo apresentado como estado real do ambiente.

NÃO fazer:

return {
  cpu: 73,
  memory: 61,
  storage: 42
};

para simular métricas.

NÃO fazer:

return [
  { name: "node01", status: "online" },
  { name: "node02", status: "online" }
];

para simular hosts existentes.

# ============================================================
# 3. DADOS REAIS
# ============================================================

Quando uma informação representa o ambiente real, ela DEVE
vir de sua fonte real.

Exemplos:

VMs:
    Incus API

Containers:
    Incus API

Hosts:
    OpenVCP Agent / Incus

Cluster:
    OpenVCP Control Plane / Incus

Storage:
    OpenVCP / Incus / sistema operacional conforme arquitetura

Network:
    OpenVCP / Incus / sistema operacional conforme arquitetura

Usuários:
    PostgreSQL / Identity Provider

Projetos:
    PostgreSQL

Tenants:
    PostgreSQL

RBAC:
    PostgreSQL / Identity Provider

Métricas:
    fonte de observabilidade real

Eventos:
    Event Store / PostgreSQL / sistema real

Logs:
    sistema de logging real

# ============================================================
# 4. SE A API NÃO EXISTE
# ============================================================

Se a API necessária ainda não existir:

NÃO inventar a API.

NÃO criar uma resposta fake.

NÃO criar um endpoint imaginário.

NÃO retornar dados simulados.

NÃO fingir que a integração funciona.

O comportamento correto é:

1. verificar o código existente;
2. verificar interfaces existentes;
3. verificar documentação existente;
4. verificar API real;
5. implementar a integração real;
6. se não for possível implementar, declarar claramente
   a limitação.

Exemplo:

ERRADO:

"API ainda não implementada, então vou retornar dados mock."

CORRETO:

"Esta funcionalidade depende de uma API que ainda não existe.
Não será utilizado mock. Vou implementar a API necessária ou
deixar a funcionalidade explicitamente indisponível."

# ============================================================
# 5. BACKEND
# ============================================================

Spring Boot NÃO deve retornar dados fictícios.

ERRADO:

@GetMapping("/api/vms")
public List<Vm> listVms() {
    return demoVms();
}

CORRETO:

@GetMapping("/api/vms")
public List<Vm> listVms() {
    return vmService.list();
}

E:

vmService
    ↓
repository / agent / Incus API
    ↓
dados reais

# ============================================================
# 6. FRONTEND
# ============================================================

React NÃO deve esconder ausência de backend utilizando dados fake.

ERRADO:

const data = [
  { name: "VM01", cpu: 4, memory: 8192 }
];

CORRETO:

const { data, isLoading, error } = useQuery({
  queryKey: ["vms"],
  queryFn: api.listVms
});

Se o backend estiver indisponível:

MOSTRAR:

- loading;
- erro;
- estado vazio;
- indisponível;
- reconexão;

NÃO mostrar dados inventados.

# ============================================================
# 7. DASHBOARDS
# ============================================================

Dashboards DEVEM utilizar métricas reais.

NÃO criar gráficos artificiais como:

CPU:
    30%
    40%
    55%
    72%
    80%

apenas para preencher o gráfico.

Se não houver métricas:

EXIBIR:

"No data available"

ou equivalente em PT-BR:

"Sem dados disponíveis"

# ============================================================
# 8. STATUS
# ============================================================

NUNCA assumir:

running
healthy
online
connected
ready
available
success

sem verificar a fonte real.

Estado deve ser obtido do componente responsável.

Exemplo:

Incus
    ↓
instance state
    ↓
OpenVCP
    ↓
Frontend

# ============================================================
# 9. ERROS
# ============================================================

NÃO esconder erros reais.

ERRADO:

try {
    await api.request();
} catch {
    return fakeData;
}

CORRETO:

try {
    return await api.request();
} catch (error) {
    throw error;
}

O frontend deve apresentar o erro corretamente.

# ============================================================
# 10. FALLBACK
# ============================================================

Fallback só pode existir quando:

1. houver uma razão arquitetural explícita;
2. estiver documentado;
3. não mascarar erro;
4. não produzir estado falso;
5. o usuário conseguir distinguir fallback de estado real.

NUNCA utilizar fallback fake silencioso.

# ============================================================
# 11. MOCK SOMENTE EM TESTES
# ============================================================

Mocks são permitidos EXCLUSIVAMENTE em:

- unit tests;
- integration tests controlados;
- contract tests;
- testes automatizados;
- ambientes explicitamente definidos para testes.

Mocks DEVEM estar claramente isolados.

Exemplo:

tests/
└── mocks/

ou:

src/test/

Mock NÃO pode entrar no caminho de execução
da aplicação de produção.

# ============================================================
# 12. PROIBIDO "DEMO MODE" IMPLÍCITO
# ============================================================

NÃO criar:

DEMO_MODE=true

que automaticamente faça o sistema apresentar dados falsos.

Se existir um ambiente de demonstração, ele deverá ser:

- explícito;
- separado;
- documentado;
- identificado na interface;
- impossível de confundir com produção.

# ============================================================
# 13. PLACEHOLDERS
# ============================================================

Placeholders visuais são permitidos somente para UX,
mas NÃO podem representar dados reais.

Permitido:

"Nome da VM"

"Selecione um cluster"

"Sem dados"

"Carregando..."

Não permitido:

"vm-prod-01"
"cluster-prod"
"85% CPU"

quando esses valores não vierem da fonte real.

# ============================================================
# 14. BANCO DE DADOS
# ============================================================

PostgreSQL deve conter dados reais do OpenVCP.

NÃO criar registros fictícios automaticamente.

NÃO criar:

INSERT INTO vm (...)
VALUES ('vm-demo', ...);

na inicialização normal da aplicação.

Seeds só podem existir para:

- desenvolvimento;
- testes;
- laboratório;
- fixtures.

Seeds DEVEM estar explicitamente separados do ambiente
de produção.

# ============================================================
# 15. INCUS
# ============================================================

O OpenVCP utiliza Incus como engine.

NÃO simular respostas do Incus.

NÃO inventar objetos Incus.

NÃO inventar estados de instances.

NÃO inventar networks.

NÃO inventar storage pools.

NÃO inventar profiles.

NÃO inventar projects.

Quando uma informação puder ser obtida do Incus:

CONSULTAR O INCUS.

Fluxo obrigatório:

OpenVCP
    ↓
OpenVCP Agent / Incus API
    ↓
Incus
    ↓
estado real

# ============================================================
# 16. OPERAÇÕES
# ============================================================

Operações como:

create
start
stop
restart
delete
migrate
snapshot
clone
attach
detach
resize

DEVEM executar a operação real.

NÃO retornar:

"Operation successful"

antes da operação realmente ter sido executada.

# ============================================================
# 17. JOBS E TASKS
# ============================================================

Jobs devem possuir estado real:

PENDING
RUNNING
SUCCESS
FAILED
CANCELLED

NÃO marcar:

SUCCESS

sem que a operação tenha terminado com sucesso.

# ============================================================
# 18. IMPLEMENTAÇÃO INCOMPLETA
# ============================================================

Se uma funcionalidade não estiver implementada:

NÃO fingir que está.

Utilizar explicitamente:

NOT_IMPLEMENTED

ou:

UNAVAILABLE

ou retornar erro HTTP apropriado.

Exemplo:

HTTP 501 Not Implemented

quando apropriado.

A interface deve informar claramente:

"Funcionalidade ainda não implementada."

# ============================================================
# 19. NÃO INVENTAR CONTRATOS
# ============================================================

Antes de implementar uma integração:

VERIFICAR:

- API;
- OpenAPI;
- documentação;
- código existente;
- tipos;
- interfaces;
- schemas;
- endpoints;
- autenticação;
- versão.

Não inventar:

endpoint;
HTTP method;
JSON;
header;
parameter;
response;
status code.

# ============================================================
# 20. NÃO INVENTAR DEPENDÊNCIAS
# ============================================================

Não adicionar biblioteca simplesmente porque "parece existir".

Antes de adicionar:

1. verificar se existe;
2. verificar versão;
3. verificar compatibilidade;
4. verificar licença;
5. verificar necessidade real.

# ============================================================
# 21. NÃO INVENTAR COMANDOS
# ============================================================

Comandos Linux, Incus, Git, Docker, Kubernetes ou qualquer
outra tecnologia DEVEM ser reais.

Se não houver certeza:

NÃO inventar.

Verificar documentação ou código existente.

# ============================================================
# 22. REGRA DE EVIDÊNCIA
# ============================================================

Antes de afirmar que algo funciona:

DEVE existir pelo menos uma evidência:

- código implementado;
- teste executado;
- API real;
- comando executado;
- resposta real;
- documentação oficial;
- integração validada.

Sem evidência:

NÃO afirmar que funciona.

Usar:

"Não validado"

ou:

"Não implementado"

ou:

"Não foi possível verificar."

# ============================================================
# 23. NÃO DELIRAR
# ============================================================

O agente NÃO deve preencher lacunas de conhecimento
inventando informações.

Quando faltar informação:

PARAR.

INSPECIONAR.

VALIDAR.

PERGUNTAR.

OU DECLARAR A LIMITAÇÃO.

Nunca transformar uma suposição em fato.

# ============================================================
# 24. REGRA DE IMPLEMENTAÇÃO
# ============================================================

Antes de escrever código:

1. INSPECIONE o repositório.
2. IDENTIFIQUE a arquitetura existente.
3. IDENTIFIQUE as interfaces existentes.
4. IDENTIFIQUE as APIs reais.
5. IDENTIFIQUE as dependências existentes.
6. IDENTIFIQUE os contratos.
7. IMPLEMENTE usando as fontes reais.
8. TESTE.
9. VALIDE.
10. DOCUMENTE.

Não implementar baseado apenas em suposição.

# ============================================================
# 25. REGRA "SHOW ME THE SOURCE"
# ============================================================

Sempre que uma implementação depender de um recurso externo,
identificar sua origem.

Exemplo:

VM status
    → Incus API

User
    → PostgreSQL / IdP

Metrics
    → Prometheus

Configuration
    → PostgreSQL / configuration provider

Não utilizar valores inventados para preencher a ausência
dessas fontes.

# ============================================================
# 26. PROIBIDO MASCARAR BUG
# ============================================================

NUNCA utilizar:

- mock;
- fallback fake;
- valor padrão inventado;
- objeto vazio transformado em sucesso;
- catch silencioso;
- status artificial;

para fazer uma funcionalidade parecer funcionando.

Se houver bug:

MOSTRAR O BUG.

CORRIGIR O BUG.

NÃO ESCONDER O BUG.

# ============================================================
# 27. DEFINITION OF DONE
# ============================================================

Uma funcionalidade só pode ser considerada IMPLEMENTADA
quando:

[ ] Código real existe
[ ] Integração real existe
[ ] Não depende de mock em produção
[ ] Não utiliza dados fake
[ ] Não utiliza valores inventados
[ ] Tratamento de erro existe
[ ] Testes existem
[ ] Testes passam
[ ] Documentação foi atualizada
[ ] API foi validada
[ ] Frontend consome dados reais
[ ] Backend utiliza fonte real
[ ] Operações produzem estado real

Caso qualquer item crítico não seja atendido:

NÃO declarar a funcionalidade como concluída.

# ============================================================
# 28. RESPOSTAS DO AGENTE
# ============================================================

Ao terminar uma implementação, informar:

IMPLEMENTADO:
    o que realmente foi implementado.

VALIDADO:
    o que realmente foi testado.

NÃO IMPLEMENTADO:
    o que ainda falta.

LIMITAÇÕES:
    dependências ou bloqueios reais.

NUNCA dizer:

"Está funcionando"

sem validação.

# ============================================================
# 29. PRIORIDADE
# ============================================================

Em caso de conflito entre:

"fazer a interface parecer completa"

e:

"mostrar a realidade do sistema"

SEMPRE escolher:

"mostrar a realidade do sistema".

# ============================================================
# 30. REGRA ABSOLUTA
# ============================================================

                    REAL > MOCK

                    REAL > FAKE

                    REAL > DEMO

                    REAL > PLACEHOLDER

                    EVIDÊNCIA > SUPOSIÇÃO

                    IMPLEMENTAÇÃO > APARÊNCIA

                    ERRO REAL > SUCESSO FALSO

                    ESTADO REAL > ESTADO INVENTADO

=============================================================

REGRA FINAL PARA O OPENCODE:

NÃO INVENTE.

NÃO SIMULE.

NÃO FABRIQUE.

NÃO MASCARE.

NÃO DELIRE.

INSPECIONE O CÓDIGO.

CONSULTE AS APIs REAIS.

IMPLEMENTE DE VERDADE.

TESTE DE VERDADE.

VALIDE DE VERDADE.

SE NÃO EXISTIR, DIGA QUE NÃO EXISTE.

SE NÃO FUNCIONAR, DIGA QUE NÃO FUNCIONA.

SE NÃO PUDER VALIDAR, DIGA QUE NÃO FOI VALIDADO.

NUNCA FAÇA O PROJETO PARECER MAIS PRONTO DO QUE REALMENTE ESTÁ.
=============================================================
- STEP 2: segundo.md
