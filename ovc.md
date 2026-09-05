# CLI: ovc
# PROMPT — DESENVOLVIMENTO DA CLI `ovc`

Você é um engenheiro de software sênior especializado em **Go, CLI, Linux, Incus, APIs REST, infraestrutura e plataformas de virtualização**.

Sua tarefa é desenvolver a CLI oficial do projeto:

**OpenVCP CLI — `ovc`**

A CLI deve ser implementada em **Golang** e funcionar como uma ferramenta profissional de infraestrutura, com experiência de uso semelhante à CLI do **Incus**, porém orientada ao ecossistema OpenVCP.

---

# 1. OBJETIVO

Criar uma CLI chamada:

```text
ovc
```

Binário:

```text
/usr/local/bin/ovc
```

A CLI será executada diretamente no **Host Rocky Linux 10.x**, onde também estarão instalados:

```text
Incus
OpenVCP Agent
ovc
```

A CLI NÃO deve ser executada dentro de um LXC como componente obrigatório.

Arquitetura:

```text
Rocky Linux 10.x Host
│
├── Incus
├── OpenVCP Agent
├── ovc
│
├── LXC openvcp
├── LXC openvdc
├── LXC openvp
├── LXC openvcp-manager
├── LXC openvcp-ui
├── LXC openvcp-api
├── LXC openvcp-db
├── LXC openvcp-terraform
├── LXC openvcp-appliance
├── LXC openvcp-observability
└── LXC openvcp-docs
```

A `ovc` deve ser capaz de manipular os recursos do OpenVCP através das interfaces reais disponíveis.

---

# 2. REGRA FUNDAMENTAL

NÃO criar uma CLI de demonstração.

NÃO criar comandos falsos.

NÃO criar respostas simuladas.

NÃO criar dados hardcoded.

NÃO criar máquinas virtuais fictícias.

NÃO criar hosts fictícios.

NÃO criar status fictícios.

NÃO criar operações que apenas imprimem mensagens dizendo que funcionaram.

Toda operação deve executar uma ação real ou retornar explicitamente que a funcionalidade ainda não está implementada.

Regra:

```text
NÃO INVENTE.
NÃO SIMULE.
NÃO FABRIQUE.
NÃO MASCARARE.
NÃO DELIRE.

INSPECIONE.
IMPLEMENTE.
EXECUTE.
VALIDE.
RETORNE O RESULTADO REAL.
```

Se uma funcionalidade ainda não existir:

```text
NOT_IMPLEMENTED
```

ou erro equivalente apropriado.

Nunca simular sucesso.

---

# 3. TECNOLOGIA

Utilizar:

```text
Go
```

Priorizar:

```text
Go moderno
go modules
context.Context
net/http
encoding/json
os
os/exec
crypto/tls
errors
fmt
io
path/filepath
```

Utilizar bibliotecas externas somente quando realmente necessárias.

Antes de adicionar uma dependência:

1. verificar se a funcionalidade pode ser implementada usando a biblioteca padrão;
2. verificar licença;
3. verificar manutenção;
4. evitar dependências desnecessárias.

---

# 4. EXPERIÊNCIA DE USO

A CLI deve seguir a filosofia de ferramentas como:

```text
incus
kubectl
terraform
docker
virsh
```

Exemplos:

```bash
ovc list
ovc host list
ovc vm list
ovc lxc list
ovc network list
ovc storage list
ovc image list
```

Operações:

```bash
ovc vm create
ovc vm start
ovc vm stop
ovc vm restart
ovc vm delete
```

Containers:

```bash
ovc lxc create
ovc lxc start
ovc lxc stop
ovc lxc restart
ovc lxc delete
```

---

# 5. PRINCÍPIO IMPORTANTE

A CLI deve permitir administrar recursos **sem que o administrador precise entrar manualmente no LXC**.

Exemplo:

```bash
ovc lxc exec openvcp-ui -- bash
```

ou:

```bash
ovc exec openvcp-ui -- bash
```

Também deve permitir executar comandos diretamente:

```bash
ovc exec openvcp-ui -- hostname
```

```bash
ovc exec openvcp-ui -- ip addr
```

```bash
ovc exec openvcp-ui -- systemctl status nginx
```

```bash
ovc exec openvcp-db -- psql -U postgres
```

A CLI deve utilizar as APIs/interfaces reais do Incus para executar essas operações.

Não implementar acesso direto ao banco interno do Incus.

---

# 6. ARQUITETURA

Estruturar o projeto de forma modular.

Sugestão:

```text
cli/
└── ovc/
    ├── cmd/
    │   ├── root.go
    │   ├── version.go
    │   ├── list.go
    │   │
    │   ├── host.go
    │   ├── vm.go
    │   ├── lxc.go
    │   ├── instance.go
    │   ├── image.go
    │   ├── network.go
    │   ├── storage.go
    │   ├── profile.go
    │   ├── snapshot.go
    │   ├── project.go
    │   ├── task.go
    │   ├── event.go
    │   ├── exec.go
    │   ├── config.go
    │   └── system.go
    │
    ├── internal/
    │   ├── client/
    │   ├── incus/
    │   ├── api/
    │   ├── models/
    │   ├── config/
    │   ├── output/
    │   ├── errors/
    │   └── exec/
    │
    ├── main.go
    ├── go.mod
    └── README.md
```

A estrutura pode ser modificada se houver justificativa técnica.

Não criar arquitetura excessivamente complexa.

---

# 7. FRAMEWORK CLI

Pode utilizar uma biblioteca madura para CLI, como:

```text
cobra
```

Mas primeiro avaliar se ela é realmente necessária.

Se utilizada, organizar os comandos de forma limpa.

Exemplo:

```text
ovc
├── host
├── vm
├── lxc
├── instance
├── image
├── network
├── storage
├── profile
├── snapshot
├── project
├── task
├── event
├── exec
├── config
├── system
└── version
```

---

# 8. COMANDO ROOT

Implementar:

```bash
ovc
```

Deve mostrar ajuda clara.

Implementar:

```bash
ovc --help
```

```bash
ovc -h
```

```bash
ovc version
```

```bash
ovc --version
```

---

# 9. HOST

Implementar:

```bash
ovc host list
```

```bash
ovc host show
```

```bash
ovc host info
```

Mostrar dados reais:

```text
hostname
OS
kernel
CPU
RAM
discos
interfaces
IP
Incus version
OpenVCP Agent version
```

Não inventar campos que não estejam disponíveis.

Se determinado campo não puder ser obtido:

```text
N/A
```

ou erro apropriado.

---

# 10. INSTANCES

Criar conceito genérico:

```bash
ovc instance list
```

Deve listar:

```text
NAME
TYPE
STATUS
IP
CPU
MEMORY
STORAGE
```

Quando suportado pelos dados reais.

Tipos:

```text
container
virtual-machine
```

---

# 11. LXC

Implementar:

```bash
ovc lxc list
```

```bash
ovc lxc show <name>
```

```bash
ovc lxc create <name>
```

```bash
ovc lxc start <name>
```

```bash
ovc lxc stop <name>
```

```bash
ovc lxc restart <name>
```

```bash
ovc lxc delete <name>
```

```bash
ovc lxc rename <old> <new>
```

```bash
ovc lxc config show <name>
```

```bash
ovc lxc config set <name> <key> <value>
```

```bash
ovc lxc snapshot create <name> <snapshot>
```

```bash
ovc lxc snapshot list <name>
```

```bash
ovc lxc snapshot restore <name> <snapshot>
```

Sempre utilizar operações reais.

---

# 12. VM

Implementar:

```bash
ovc vm list
```

```bash
ovc vm show <name>
```

```bash
ovc vm create <name>
```

```bash
ovc vm start <name>
```

```bash
ovc vm stop <name>
```

```bash
ovc vm restart <name>
```

```bash
ovc vm delete <name>
```

```bash
ovc vm rename <old> <new>
```

```bash
ovc vm config show <name>
```

```bash
ovc vm config set <name> <key> <value>
```

A implementação deve utilizar as capacidades reais do Incus.

---

# 13. EXEC

Esse é um dos comandos mais importantes.

Implementar:

```bash
ovc exec <instance> -- <command>
```

Exemplos:

```bash
ovc exec openvcp-ui -- hostname
```

```bash
ovc exec openvcp-ui -- cat /etc/os-release
```

```bash
ovc exec openvcp-ui -- systemctl status nginx
```

```bash
ovc exec openvcp-db -- systemctl status postgresql
```

Também suportar shell interativo:

```bash
ovc exec openvcp-ui -- bash
```

ou:

```bash
ovc exec openvcp-ui -- /bin/bash
```

Implementar corretamente:

```text
stdin
stdout
stderr
exit code
TTY
interactive mode
signals
```

Não executar comandos usando SSH quando o alvo for um instance local do Incus.

Preferir a API/interface de execução do Incus.

---

# 14. COMANDO SHELL

Criar também:

```bash
ovc shell <instance>
```

Equivalente conceitualmente a:

```bash
incus shell <instance>
```

Exemplo:

```bash
ovc shell openvcp-ui
```

Deve abrir shell interativo real.

---

# 15. IMAGENS

Implementar:

```bash
ovc image list
```

```bash
ovc image show <fingerprint>
```

```bash
ovc image delete <fingerprint>
```

```bash
ovc image import <file>
```

Quando possível:

```bash
ovc image copy
```

```bash
ovc image alias list
```

```bash
ovc image alias create
```

Não inventar imagens.

---

# 16. NETWORK

Implementar:

```bash
ovc network list
```

```bash
ovc network show <name>
```

```bash
ovc network create <name>
```

```bash
ovc network delete <name>
```

```bash
ovc network config show <name>
```

```bash
ovc network config set <name> <key> <value>
```

Suportar, quando a API real permitir:

```text
bridge
VLAN
IPv4
IPv6
DHCP
DNS
MTU
```

---

# 17. STORAGE

Implementar:

```bash
ovc storage list
```

```bash
ovc storage show <pool>
```

```bash
ovc storage create <pool>
```

```bash
ovc storage delete <pool>
```

```bash
ovc storage volume list <pool>
```

```bash
ovc storage volume show <pool> <volume>
```

```bash
ovc storage volume delete <pool> <volume>
```

A CLI deve reconhecer a arquitetura:

```text
openvcp-zfs
```

como storage local.

E futuramente:

```text
openvcp-ceph
```

como storage distribuído.

Não assumir que `openvcp-ceph` existe no ambiente atual.

---

# 18. PROFILES

Implementar:

```bash
ovc profile list
```

```bash
ovc profile show <profile>
```

```bash
ovc profile create <profile>
```

```bash
ovc profile delete <profile>
```

```bash
ovc profile set <profile> <key> <value>
```

---

# 19. SNAPSHOTS

Implementar:

```bash
ovc snapshot list <instance>
```

```bash
ovc snapshot create <instance> <snapshot>
```

```bash
ovc snapshot restore <instance> <snapshot>
```

```bash
ovc snapshot delete <instance> <snapshot>
```

Sempre refletir o estado real.

---

# 20. PROJECTS

Preparar suporte para:

```bash
ovc project list
```

```bash
ovc project show <project>
```

```bash
ovc project create <project>
```

```bash
ovc project delete <project>
```

Caso o backend OpenVCP ainda não possua essa funcionalidade, não simular.

Retornar:

```text
NOT_IMPLEMENTED
```

---

# 21. OPENVCP API

A CLI deve ser preparada para trabalhar com a API oficial do OpenVCP.

Arquitetura:

```text
ovc
 │
 ├── OpenVCP API
 │       │
 │       └── OpenVCP Manager
 │
 └── Incus
```

Não acoplar toda a CLI diretamente ao Spring Boot.

Criar uma camada de cliente:

```text
internal/client
```

que permita posteriormente escolher:

```text
local Incus
OpenVCP API
remote OpenVCP endpoint
```

---

# 22. CONFIGURAÇÃO

Implementar:

```bash
ovc config
```

```bash
ovc config show
```

```bash
ovc config set <key> <value>
```

Configurações esperadas:

```text
remote
project
tls
certificate
token
timeout
format
```

Exemplo:

```bash
ovc config set remote https://10.105.0.205
```

Não armazenar secrets em texto puro se houver alternativa segura.

---

# 23. REMOTES

Inspirar-se no modelo do Incus.

Exemplo:

```bash
ovc remote list
```

```bash
ovc remote add lab https://10.105.0.205
```

```bash
ovc remote remove lab
```

```bash
ovc remote set-default lab
```

Permitir:

```bash
ovc lab:vm list
```

ou:

```bash
ovc remote:vm list
```

Definir sintaxe consistente e documentá-la.

---

# 24. API LOCAL

Quando executada no host OpenVCP, a CLI deve conseguir detectar:

```text
Incus local socket
```

e utilizar a interface local quando apropriado.

Não depender obrigatoriamente de:

```text
127.0.0.1
```

quando existir socket Unix apropriado.

---

# 25. SAÍDA

Por padrão, saída humana:

```text
+----------------+-----------+---------+
| NAME           | TYPE      | STATUS  |
+----------------+-----------+---------+
| openvcp-ui     | CONTAINER | RUNNING |
| openvcp-db     | CONTAINER | RUNNING |
+----------------+-----------+---------+
```

Também implementar:

```bash
--format table
```

```bash
--format json
```

```bash
--format yaml
```

Exemplo:

```bash
ovc lxc list --format json
```

Não alterar dados apenas porque o formato é JSON.

---

# 26. MACHINE READABLE

A CLI deverá ser adequada para:

```text
Bash
Ansible
Terraform
OpenCode
CI/CD
GitOps
scripts
```

Exemplo:

```bash
ovc lxc list --format json
```

deve retornar JSON válido.

Não adicionar texto de log misturado ao stdout.

Logs devem utilizar stderr.

---

# 27. EXIT CODES

Definir códigos de saída consistentes.

Exemplo:

```text
0  sucesso
1  erro genérico
2  argumento inválido
3  recurso não encontrado
4  operação não permitida
5  autenticação
6  conexão
7  timeout
8  operação não implementada
```

Documentar.

---

# 28. ERROS

Mensagens devem ser claras.

Exemplo:

```text
Error: instance "openvcp-ui" not found
```

Não:

```text
Something went wrong.
```

Quando possível mostrar:

```text
resource
operation
reason
```

Exemplo:

```text
Error: failed to start instance "openvcp-ui":
instance is already running
```

---

# 29. VERBOSE / DEBUG

Implementar:

```bash
--verbose
```

e:

```bash
--debug
```

Nunca imprimir secrets.

Nunca imprimir:

```text
tokens
passwords
private keys
credentials
```

---

# 30. TIMEOUT

Todas as operações de rede/API devem utilizar:

```text
context.Context
```

com timeout configurável.

Não criar chamadas HTTP sem controle de timeout.

---

# 31. TLS

Implementar TLS corretamente.

NÃO:

```text
InsecureSkipVerify=true
```

como comportamento padrão.

Se houver opção para ignorar validação TLS:

```bash
--tls-skip-verify
```

deve exigir configuração explícita.

Nunca habilitar isso silenciosamente.

---

# 32. CONCORRÊNCIA

Não criar goroutines desnecessárias.

Quando houver operações paralelas:

```text
context
wait groups
error propagation
cancellation
```

devem ser tratados corretamente.

---

# 33. OPERAÇÕES ASSÍNCRONAS

Incus e OpenVCP podem retornar operações assíncronas.

A CLI deve tratar corretamente:

```text
operation ID
status
progress
success
failure
cancel
```

Exemplo:

```bash
ovc task list
```

```bash
ovc task show <id>
```

```bash
ovc task wait <id>
```

Nunca retornar:

```text
Success
```

antes de a operação realmente ter sido concluída, quando a API fornecer essa informação.

---

# 34. EVENTOS

Preparar:

```bash
ovc event list
```

```bash
ovc event watch
```

Exemplo:

```bash
ovc event watch
```

Pode utilizar eventos reais fornecidos pelo Incus/OpenVCP.

Não criar eventos artificiais.

---

# 35. SISTEMA

Criar comandos:

```bash
ovc system info
```

```bash
ovc system version
```

```bash
ovc system health
```

O health check deve verificar dados reais.

Exemplo:

```text
Incus: OK
Agent: OK
API: OK
Database: OK
```

Somente mostrar `OK` se realmente tiver sido verificado.

---

# 36. INTEGRAÇÃO COM OPENVCP AGENT

O Agent roda diretamente no Host.

A CLI pode futuramente consultar:

```text
CPU
RAM
disk
network
host health
services
```

através do Agent.

Criar uma abstração:

```text
AgentClient
```

Não implementar protocolo fictício.

Se o Agent ainda não tiver API definida:

```text
NOT_IMPLEMENTED
```

e documentar o contrato necessário.

---

# 37. INTEGRAÇÃO COM OPENVCP API

Criar:

```text
OpenVCPClient
```

para comunicação REST.

Exemplo conceitual:

```text
GET    /api/v1/hosts
GET    /api/v1/instances
POST   /api/v1/instances
DELETE /api/v1/instances/{id}
```

ATENÇÃO:

Esses endpoints são apenas exemplos arquiteturais.

NÃO implementar endpoints inventados.

Primeiro:

1. inspecionar o código real do OpenVCP API;
2. localizar controllers;
3. localizar DTOs;
4. localizar rotas;
5. localizar contratos;
6. implementar o cliente conforme os contratos reais.

---

# 38. INCUS

A CLI deve tratar o Incus como engine de virtualização.

Arquitetura:

```text
OpenVCP
   │
   └── Incus
        │
        ├── Containers
        ├── VMs
        ├── Images
        ├── Networks
        ├── Storage
        ├── Profiles
        └── Snapshots
```

Não modificar:

```text
Incus internal database
```

diretamente.

Não manipular:

```text
CowsQL
SQLite
```

diretamente.

Utilizar APIs/interfaces suportadas pelo Incus.

---

# 39. COMANDOS DE ATALHO

Criar comandos de conveniência:

```bash
ovc list
```

equivalente a uma visão geral.

Exemplo:

```text
HOST
INSTANCES
NETWORK
STORAGE
```

Também:

```bash
ovc status
```

para visão geral real da plataforma.

---

# 40. COMPLETION

Implementar autocomplete:

```bash
ovc completion bash
```

```bash
ovc completion zsh
```

```bash
ovc completion fish
```

```bash
ovc completion powershell
```

---

# 41. MAN PAGE

Preparar geração:

```text
ovc(1)
```

e documentação dos principais comandos.

---

# 42. TESTES

Criar testes unitários.

Testar pelo menos:

```text
argument parsing
configuration
API client
JSON parsing
error handling
exit codes
output formatting
TLS
timeouts
remote handling
```

Não utilizar mocks para fingir funcionamento da infraestrutura.

Mocks são permitidos apenas para testes isolados de componentes, quando necessário.

Nunca devem entrar no binário final.

---

# 43. TESTES DE INTEGRAÇÃO

Criar estrutura para testes reais contra Incus.

Exemplo:

```text
integration/
```

Os testes devem detectar automaticamente se o ambiente está disponível.

Se não estiver:

```text
SKIPPED
```

e não:

```text
PASS
```

---

# 44. BUILD

O projeto deve compilar com:

```bash
go build ./...
```

E:

```bash
go test ./...
```

E:

```bash
go vet ./...
```

Se houver lint configurado:

```bash
golangci-lint
```

---

# 45. BINÁRIO

O resultado final deverá ser:

```text
ovc
```

Instalação:

```bash
install -m 0755 ovc /usr/local/bin/ovc
```

Verificação:

```bash
ovc version
```

---

# 46. LINUX / ROCKY LINUX

A CLI será prioritariamente utilizada em:

```text
Rocky Linux 10.x
```

Deve funcionar corretamente em Linux moderno.

Não assumir Ubuntu.

Não assumir Debian.

Não criar dependências específicas de Ubuntu.

---

# 47. SEGURANÇA

Implementar:

```text
TLS
certificate validation
secure credential storage
least privilege
input validation
command injection protection
path validation
```

Especialmente importante no:

```bash
ovc exec
```

Não montar comandos concatenando strings de forma insegura.

Os argumentos devem ser tratados como argumentos separados.

---

# 48. NUNCA USAR

Não usar:

```text
eval
shell=True
strings concatenadas para executar comandos
hardcoded passwords
hardcoded tokens
fake resources
demo mode
simulation mode
```

Não criar:

```text
DEMO_MODE=true
```

como fallback.

---

# 49. DOCUMENTAÇÃO

Criar:

```text
README.md
docs/
```

Documentar:

```text
instalação
build
configuração
remotes
autenticação
TLS
host
instances
LXC
VM
network
storage
images
profiles
snapshots
exec
shell
tasks
events
API
troubleshooting
development
```

---

# 50. EXEMPLOS

README deve conter exemplos reais:

```bash
ovc host info
```

```bash
ovc lxc list
```

```bash
ovc lxc show openvcp-ui
```

```bash
ovc exec openvcp-ui -- hostname
```

```bash
ovc shell openvcp-ui
```

```bash
ovc network list
```

```bash
ovc storage list
```

```bash
ovc image list
```

---

# 51. COMPATIBILIDADE CONCEITUAL COM INCUS

A experiência deve ser familiar para quem conhece:

```bash
incus list
incus exec
incus shell
incus launch
incus stop
incus start
incus delete
incus config
incus network
incus storage
incus image
incus snapshot
```

A `ovc` deve oferecer uma experiência equivalente quando fizer sentido.

Porém:

```text
ovc != wrapper superficial do Incus
```

A `ovc` é a CLI oficial do OpenVCP.

---

# 52. DIFERENCIAL DA OVC

A grande diferença é:

```text
Incus CLI
    ↓
Engine de virtualização

ovc
    ↓
OpenVCP Platform
    ↓
Compute
Storage
Network
Hosts
Projects
Users
Tasks
Observability
Automation
GitOps
Terraform
Incus
```

A CLI deve evoluir para administrar toda a plataforma.

---

# 53. FUTURO

Preparar arquitetura para:

```text
ovc cluster
ovc host
ovc tenant
ovc project
ovc user
ovc role
ovc policy
ovc backup
ovc restore
ovc migrate
ovc observability
ovc alert
ovc terraform
ovc gitops
```

Mas NÃO implementar funcionalidades inexistentes apenas para preencher a árvore de comandos.

---

# 54. PRINCÍPIO DE EVOLUÇÃO

Implementar primeiro:

```text
Phase 1
│
├── root
├── version
├── config
├── host
├── instance
├── lxc
├── vm
├── exec
├── shell
├── image
├── network
├── storage
├── profile
└── snapshot
```

Depois:

```text
Phase 2
│
├── remote
├── project
├── task
├── event
├── system
└── OpenVCP API
```

Depois:

```text
Phase 3
│
├── cluster
├── migration
├── backup
├── observability
├── GitOps
└── Terraform
```

---

# 55. PROCESSO DE DESENVOLVIMENTO

Antes de escrever código:

1. Inspecione o repositório.
2. Identifique a arquitetura existente.
3. Verifique se já existe código da CLI.
4. Verifique contratos da OpenVCP API.
5. Verifique integração existente com Incus.
6. Verifique modelos existentes.
7. Verifique padrões de logging.
8. Verifique padrões de configuração.
9. Verifique testes existentes.
10. Verifique documentação existente.

Não substituir código existente sem necessidade.

---

# 56. REGRA CONTRA ALUCINAÇÃO

Se não encontrar:

```text
API
endpoint
estrutura
campo
comando
contrato
protocolo
configuração
```

não inventar.

Dizer:

```text
Não encontrado no código/documentação atual.
```

ou implementar somente aquilo que puder ser comprovado.

---

# 57. DEFINITION OF DONE

A CLI somente será considerada pronta quando:

```text
[ ] compila
[ ] testes passam
[ ] go vet passa
[ ] comandos possuem help
[ ] operações usam APIs reais
[ ] Incus é integrado corretamente
[ ] exec funciona realmente
[ ] shell funciona realmente
[ ] JSON funciona
[ ] YAML funciona
[ ] exit codes são consistentes
[ ] erros são tratados
[ ] TLS é seguro
[ ] secrets não aparecem nos logs
[ ] documentação existe
[ ] instalação funciona no Rocky Linux 10
[ ] não existem mocks em produção
[ ] não existem dados fake
[ ] não existem operações simuladas
```

---

# 58. REGRA FINAL

A `ovc` não deve fingir que o OpenVCP possui funcionalidades que ainda não existem.

Se existe:

```text
IMPLEMENTE.
```

Se existe parcialmente:

```text
IMPLEMENTE O QUE EXISTE.
```

Se não existe:

```text
NOT_IMPLEMENTED
```

Se não puder validar:

```text
NÃO VALIDADO
```

Se falhar:

```text
MOSTRE O ERRO REAL.
```

Nunca esconda falhas.

Nunca transforme erro em sucesso.

Nunca transforme ausência de implementação em funcionalidade fictícia.

---

# OBJETIVO FINAL

Entregar uma CLI profissional:

```text
ovc
```

escrita em:

```text
Golang
```

executada diretamente no:

```text
Rocky Linux 10.x Host
```

integrada ao:

```text
Incus
OpenVCP Agent
OpenVCP API
OpenVCP Manager
```

com experiência semelhante à:

```text
incus
```

mas destinada a ser a interface oficial de administração do:

```text
OpenVCP — Open Virtual Compute Platform
```

A CLI deve ser real, segura, extensível, automatizável e adequada para administração de infraestrutura em produção.

**NÃO INVENTE. NÃO SIMULE. NÃO FABRIQUE. NÃO MASCARARE. NÃO DELIRE.**

**INSPECIONE O CÓDIGO. CONSULTE AS APIS REAIS. IMPLEMENTE DE VERDADE. TESTE DE VERDADE. VALIDE DE VERDADE.**

