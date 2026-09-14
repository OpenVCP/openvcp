# OpenVCP — GitOps

**Projeto:** OpenVCP
**Nome:** Open Virtual Compute Platform
**Repositório:** `https://github.com/rsdenck/openvcp.git`
**Modelo:** GitOps / Infrastructure as Code / Everything as Code
**Status:** Definição oficial
**Versão:** 1.0

---

## 1. Objetivo

O OpenVCP utilizará **Git como fonte oficial de verdade (Source of Truth)** para todo o projeto.

O princípio fundamental é:

> **Everything that can be versioned must be versioned.**

Todo conteúdo necessário para construir, testar, instalar, configurar, operar, atualizar e recuperar o OpenVCP deverá estar versionado no repositório Git.

O repositório oficial é:

```text
https://github.com/rsdenck/openvcp.git
```

O GitOps do OpenVCP deverá permitir:

* desenvolvimento reproduzível;
* builds reproduzíveis;
* infraestrutura declarativa;
* configuração versionada;
* releases rastreáveis;
* rollback;
* auditoria;
* CI/CD;
* automação;
* recuperação do appliance;
* instalação automatizada;
* gerenciamento de clusters;
* gerenciamento de workloads;
* controle de mudanças;
* colaboração entre desenvolvedores e administradores.

---

# 2. Princípio fundamental

A arquitetura GitOps do OpenVCP segue:

```text
                    GitHub
                      │
                      │
              Source of Truth
                      │
          ┌───────────┴───────────┐
          │                       │
       Git Push                Pull Request
          │                       │
          └───────────┬───────────┘
                      │
                 GitHub Actions
                      │
          ┌───────────┼───────────┐
          │           │           │
        Build       Test       Security
          │           │           │
          └───────────┼───────────┘
                      │
                   Release
                      │
          ┌───────────┴───────────┐
          │                       │
       Artifacts              Packages
          │                       │
          └───────────┬───────────┘
                      │
                 OpenVCP Appliance
                      │
              ┌───────┴────────┐
              │                │
           OpenVCP Node    OpenVCP Node
              │                │
            Incus            Incus
```

---

# 3. Source of Truth

O GitHub será o **Source of Truth primário** do OpenVCP.

Nenhuma configuração crítica deverá existir exclusivamente em um servidor.

Exemplo incorreto:

```text
Servidor
└── configuração manual
```

Modelo correto:

```text
Git
│
├── configuração declarativa
├── código
├── manifests
├── templates
├── documentação
├── workflows
└── políticas
       │
       ▼
     Deploy
       │
       ▼
    OpenVCP
```

---

# 4. Tudo deve ser versionado

O projeto deverá versionar, quando aplicável:

```text
Código-fonte
Configuração
Infraestrutura
Manifests
Templates
Schemas
Banco de dados
Migrações
API
Frontend
Backend
Agent
CLI
Terraform Provider
Documentação
Testes
CI/CD
Containers
Containerfiles
Systemd units
Scripts
Instalador
Appliance
Configuração de rede
Configuração de storage
Políticas
RBAC
RBAC templates
Dashboards
Alertas
Observabilidade
Arquivos de build
Release metadata
Checksums
SBOM
```

---

# 5. O que NÃO deve ser versionado

Credenciais e dados secretos **não devem ser armazenados no Git**.

Nunca versionar:

```text
Senhas
Tokens
PATs
SSH private keys
API keys
Cloud credentials
TLS private keys
Certificados privados
Secrets de produção
Banco de dados com credenciais
Arquivos .env contendo secrets
Tokens do Incus
Tokens do GitHub
Credenciais de registries
Credenciais de storage
Credenciais de hypervisor
```

Exemplo:

```text
.env
.env.production
credentials.yaml
secrets.yaml
id_rsa
*.key
```

não devem entrar no repositório.

Utilizar:

```text
GitHub Secrets
GitHub Environments
Secret Manager
Vault
SOPS
External Secrets
```

quando necessário.

O GitHub suporta secrets em níveis de repositório, ambiente e organização, e recomenda limitar as permissões das credenciais ao mínimo necessário.

---

# 6. `.gitignore`

O repositório deverá possuir um `.gitignore` abrangente.

Exemplo mínimo:

```gitignore
# Environment
.env
.env.*
!.env.example

# Secrets
*.secret
*.secrets
*.key
*.pem
credentials.*
secrets.*

# Java
target/
*.class

# Node
node_modules/
dist/
build/
coverage/

# IDE
.idea/
.vscode/
*.swp
*.swo

# OS
.DS_Store
Thumbs.db

# Logs
*.log
logs/

# Temporary
tmp/
temp/

# Runtime
run/
*.pid

# Terraform
.terraform/
*.tfstate
*.tfstate.*
crash.log

# Docker
docker-compose.override.yml

# Generated
generated/
artifacts/
```

Arquivos de exemplo devem ser versionados:

```text
.env.example
config.example.yaml
application.example.yaml
```

---

# 7. Estrutura Git

O repositório deverá possuir uma estrutura organizada por domínio.

```text
openvcp/
│
├── .github/
│   ├── workflows/
│   ├── ISSUE_TEMPLATE/
│   ├── PULL_REQUEST_TEMPLATE.md
│   ├── CODEOWNERS
│   └── dependabot.yml
│
├── docs/
│
├── backend/
│   └── openvcp-manager/
│
├── frontend/
│   └── openvcp-ui/
│
├── agent/
│   └── openvcp-agent/
│
├── cli/
│   └── openvcp-cli/
│
├── terraform/
│   └── terraform-provider-openvcp/
│
├── appliance/
│   ├── installer/
│   ├── system/
│   ├── images/
│   └── manifests/
│
├── deploy/
│   ├── development/
│   ├── staging/
│   └── production/
│
├── infrastructure/
│   ├── network/
│   ├── storage/
│   ├── cluster/
│   └── hosts/
│
├── scripts/
│
├── tests/
│
├── Makefile
├── README.md
├── LICENSE
├── CONTRIBUTING.md
├── SECURITY.md
├── CODE_OF_CONDUCT.md
├── .gitignore
└── .editorconfig
```

---

# 8. Branch principal

A branch principal será:

```text
main
```

A `main` deverá representar sempre uma versão:

* compilável;
* testável;
* revisável;
* potencialmente publicável.

Não realizar desenvolvimento diretamente na `main`.

---

# 9. Branches

Modelo:

```text
main
│
├── feature/*
├── fix/*
├── hotfix/*
├── refactor/*
├── docs/*
├── security/*
└── release/*
```

Exemplos:

```text
feature/openvdc-cluster
feature/incus-agent
feature/storage-ceph
fix/vm-console
fix/network-bridge
docs/gitops
security/api-authentication
release/1.0.0
```

---

# 10. Feature Branch

Toda nova funcionalidade deverá utilizar uma branch:

```text
feature/<descricao>
```

Exemplo:

```bash
git checkout -b feature/openvdc-cluster
```

Após implementação:

```bash
git add .
git commit -m "feat(openvdc): add cluster management"

git push -u origin feature/openvdc-cluster
```

Depois deverá ser criado um Pull Request.

---

# 11. Pull Request

Toda alteração relevante deverá passar por Pull Request.

Fluxo:

```text
Developer
   │
   ▼
feature/*
   │
   ▼
Commit
   │
   ▼
Push
   │
   ▼
Pull Request
   │
   ├── Build
   ├── Unit Tests
   ├── Integration Tests
   ├── Security
   ├── Lint
   └── Review
          │
          ▼
        Merge
          │
          ▼
         main
```

---

# 12. Proteção da `main`

A branch `main` deverá possuir:

```text
Require Pull Request
Require approvals
Require status checks
Require conversation resolution
Restrict force push
Restrict branch deletion
```

Nunca utilizar:

```bash
git push --force origin main
```

---

# 13. Commits

O OpenVCP utilizará **Conventional Commits**.

Formato:

```text
<type>(<scope>): <description>
```

Tipos:

```text
feat
fix
docs
refactor
test
build
ci
perf
style
chore
security
```

Exemplos:

```text
feat(openvp): add VM creation
feat(openvdc): add cluster management
fix(agent): reconnect to Incus
fix(network): correct bridge configuration
docs(api): document VM endpoint
test(backend): add VM service tests
refactor(agent): simplify Incus client
ci(build): add frontend pipeline
security(api): validate authentication token
```

---

# 14. Versionamento

O OpenVCP utilizará **Semantic Versioning**:

```text
MAJOR.MINOR.PATCH
```

Exemplo:

```text
1.0.0
1.1.0
1.1.1
2.0.0
```

Regras:

```text
MAJOR = breaking changes

MINOR = novas funcionalidades compatíveis

PATCH = correções compatíveis
```

---

# 15. Tags

Toda release oficial deverá possuir uma tag:

```text
v1.0.0
v1.1.0
v1.1.1
```

Criar:

```bash
git tag -a v1.0.0 -m "OpenVCP v1.0.0"
git push origin v1.0.0
```

Tags de release não devem ser sobrescritas.

---

# 16. Releases

Uma release deverá gerar automaticamente:

```text
OpenVCP Appliance
ISO
Checksums
SBOM
Container Images
CLI
Terraform Provider
Documentation
Release metadata
```

Exemplo:

```text
OpenVCP v1.0.0
│
├── openvcp-1.0.0-amd64.iso
├── openvcp-1.0.0-amd64.iso.sha256
├── openvcp-cli-1.0.0-linux-amd64
├── terraform-provider-openvcp_1.0.0
├── SBOM.json
└── release.json
```

---

# 17. GitHub Actions

O CI/CD deverá utilizar:

```text
.github/workflows/
```

Workflows iniciais:

```text
ci.yml
backend.yml
frontend.yml
agent.yml
cli.yml
terraform.yml
security.yml
container.yml
appliance.yml
release.yml
documentation.yml
```

---

# 18. Pipeline CI

Todo Pull Request deverá executar:

```text
Checkout
   ↓
Dependency install
   ↓
Lint
   ↓
Build
   ↓
Unit tests
   ↓
Integration tests
   ↓
Security scan
   ↓
Artifact generation
```

Nenhuma alteração deverá ser integrada à `main` se os checks obrigatórios falharem.

---

# 19. Backend CI

Para:

```text
backend/openvcp-manager/
```

Pipeline:

```text
Maven/Gradle
    ↓
Compile
    ↓
Unit tests
    ↓
Integration tests
    ↓
Static analysis
    ↓
Dependency scan
    ↓
Package
```

Artefato:

```text
openvcp-manager.jar
```

---

# 20. Frontend CI

Para:

```text
frontend/openvcp-ui/
```

Pipeline:

```text
npm/pnpm
   ↓
Install
   ↓
Lint
   ↓
TypeScript
   ↓
Unit tests
   ↓
Build
```

Artefato:

```text
dist/
```

---

# 21. Agent CI

Para:

```text
agent/openvcp-agent/
```

Pipeline:

```text
Go build
   ↓
Go test
   ↓
Go vet
   ↓
Static analysis
   ↓
Binary
```

Arquiteturas:

```text
amd64
arm64
```

quando suportadas.

---

# 22. CLI CI

Para:

```text
cli/openvcp-cli/
```

O pipeline deverá gerar:

```text
Linux amd64
Linux arm64
```

e futuramente:

```text
Windows amd64
macOS amd64
macOS arm64
```

---

# 23. Terraform Provider

O provider:

```text
terraform/terraform-provider-openvcp/
```

deverá ser versionado independentemente, mas integrado ao ciclo de release do projeto.

Exemplo:

```text
terraform-provider-openvcp
```

Release:

```text
v1.0.0
```

---

# 24. Infraestrutura como código

Toda infraestrutura necessária para o desenvolvimento e execução do OpenVCP deverá ser declarativa.

Exemplo:

```text
infrastructure/
├── network/
├── storage/
├── cluster/
└── hosts/
```

Não depender de configuração manual sempre que a configuração puder ser automatizada.

---

# 25. Configuração declarativa

Configurações deverão possuir arquivos declarativos.

Exemplo:

```yaml
cluster:
  name: openvcp-cluster

nodes:
  - name: openvcp-node-01
  - name: openvcp-node-02
  - name: openvcp-node-03

engine:
  type: incus
```

---

# 26. GitOps e Incus

O OpenVCP utilizará o Incus como engine de virtualização.

Arquitetura:

```text
Git
 │
 ▼
OpenVCP Configuration
 │
 ▼
Spring Boot
 │
 ▼
OpenVCP Agent
 │
 ▼
Incus API
 │
 ├── VM
 └── Container
```

O OpenVCP não deverá substituir funcionalidades nativas do Incus sem necessidade.

O GitOps será responsável pela camada declarativa de gerenciamento do OpenVCP.

---

# 27. Desired State

O conceito de Desired State deverá ser adotado sempre que aplicável.

Exemplo:

```yaml
cluster:
  replicas: 3

network:
  mtu: 9000

storage:
  default_pool: default

workloads:
  - name: vm01
    type: virtual-machine
    cpu: 4
    memory: 8192
```

O sistema deverá comparar:

```text
Desired State
      │
      ▼
Current State
      │
      ▼
Reconciliation
```

---

# 28. Reconciliation

Modelo:

```text
Git
 │
 ▼
Desired State
 │
 ▼
OpenVCP Controller
 │
 ▼
Compare
 │
 ├── Same
 │     └── No action
 │
 └── Different
       │
       ▼
   Reconcile
       │
       ▼
      Incus
```

---

# 29. Ambientes

O projeto deverá possuir, quando necessário:

```text
development
staging
production
```

Estrutura:

```text
deploy/
├── development/
├── staging/
└── production/
```

Configurações específicas de ambiente não deverão duplicar toda a configuração.

Utilizar:

```text
base
+
overlays
```

quando apropriado.

---

# 30. Secrets

Credenciais fornecidas pelo sysadmin deverão ser utilizadas **fora do código-fonte**.

O fluxo recomendado para autenticação GitHub é:

```text
Sysadmin
   │
   ▼
gh auth login
   │
   ▼
GitHub Authentication
   │
   ▼
gh auth status
   │
   ▼
gh auth setup-git
   │
   ▼
Git
   │
   ▼
github.com/rsdenck/openvcp.git
```

O GitHub CLI suporta autenticação interativa através de `gh auth login` e também tokens via ambiente para automação headless.

---

# 31. Credencial do sysadmin

O OpenVCP **não armazenará a credencial do GitHub**.

O sysadmin deverá realizar a autenticação no ambiente administrativo:

```bash
gh auth login
```

Verificar:

```bash
gh auth status
```

Configurar Git:

```bash
gh auth setup-git
```

Verificar o repositório:

```bash
git remote -v
```

Resultado esperado:

```text
origin  https://github.com/rsdenck/openvcp.git
```

ou SSH, conforme a política definida pelo sysadmin.

---

# 32. Token via ambiente

Para automação headless, poderá ser utilizado:

```bash
export GH_TOKEN="..."
```

O token **não deverá ser gravado em arquivos do projeto**.

Exemplo seguro:

```bash
read -rsp "GitHub Token: " GH_TOKEN
export GH_TOKEN
echo
```

Depois:

```bash
gh auth status
```

O GitHub documenta `GH_TOKEN`/`GITHUB_TOKEN` como mecanismos de autenticação do GitHub CLI em automação.

---

# 33. Nunca fazer

Não utilizar:

```bash
git remote set-url origin https://TOKEN@github.com/rsdenck/openvcp.git
```

Não colocar:

```text
TOKEN
PAT
PASSWORD
PRIVATE KEY
```

em:

```text
README.md
.gitconfig
.env
application.yml
application.properties
scripts/
Dockerfile
compose.yaml
Terraform
GitHub Actions
```

---

# 34. GitHub Secrets

Para CI/CD, utilizar:

```text
Settings
  ↓
Secrets and variables
  ↓
Actions
```

ou:

```bash
gh secret set SECRET_NAME
```

Os secrets são armazenados de forma protegida pelo GitHub e podem ser disponibilizados explicitamente aos workflows.

---

# 35. Dependências

Dependências deverão ser versionadas por meio dos arquivos de gerenciamento correspondentes.

Exemplos:

```text
pom.xml
build.gradle
package.json
package-lock.json
pnpm-lock.yaml
go.mod
go.sum
*.tf
```

Lockfiles deverão ser commitados quando suportados pela tecnologia.

---

# 36. Dependências de sistema

Dependências do appliance também deverão ser documentadas.

Exemplo:

```text
Linux
systemd
Incus
QEMU
LXC
Open vSwitch
NetworkManager
Storage backend
Java
Node.js
Go
```

Versões mínimas deverão ser documentadas em:

```text
docs/02-appliance/dependencies.md
```

---

# 37. Container Images

Containerfiles deverão ser versionados:

```text
Containerfile
Dockerfile
compose.yaml
```

Imagens deverão possuir tags imutáveis.

Exemplo:

```text
openvcp-manager:1.0.0
openvcp-agent:1.0.0
openvcp-ui:1.0.0
```

Evitar depender exclusivamente de:

```text
latest
```

---

# 38. Artifacts

Artefatos gerados durante CI não deverão ser commitados no Git.

Exemplo:

```text
target/
dist/
build/
*.jar
*.iso
*.tar.gz
```

deverão ser publicados como:

```text
GitHub Actions Artifacts
GitHub Releases
Container Registry
Package Registry
```

conforme o caso.

---

# 39. Documentação

Documentação é código.

Portanto:

```text
docs/
```

também deverá passar por:

```text
Pull Request
Review
Versionamento
CI
Release
```

Alterações arquiteturais deverão atualizar a documentação correspondente.

---

# 40. ADR

Decisões arquiteturais deverão utilizar ADR:

```text
docs/01-architecture/adr/
```

Exemplo:

```text
0001-incus-as-virtualization-engine.md
0002-spring-boot-control-plane.md
0003-react-frontend.md
0004-gitops-model.md
0005-cluster-architecture.md
```

Formato:

```text
Context
Decision
Alternatives
Consequences
Status
```

---

# 41. Segurança

O pipeline deverá executar verificações de segurança.

Mínimo:

```text
Dependency scanning
Secret scanning
SAST
Container scanning
SBOM
```

Nenhum secret detectado deverá ser integrado ao repositório.

---

# 42. SBOM

Cada release deverá possuir um SBOM.

Exemplo:

```text
openvcp-1.0.0-sbom.json
```

O SBOM deverá representar as dependências utilizadas na release.

---

# 43. Auditoria

Todas as alterações deverão ser rastreáveis através de:

```text
Commit
Author
Timestamp
Pull Request
Review
CI
Tag
Release
Artifact
```

Fluxo:

```text
Requirement
    ↓
Issue
    ↓
Branch
    ↓
Commit
    ↓
Pull Request
    ↓
Review
    ↓
CI
    ↓
Merge
    ↓
Tag
    ↓
Release
```

---

# 44. Rollback

O GitOps deverá permitir rollback através de versões conhecidas.

Exemplo:

```text
v1.3.0
   ↓
problema
   ↓
rollback
   ↓
v1.2.4
```

Nunca realizar rollback através de alterações manuais não rastreadas.

---

# 45. Disaster Recovery

O repositório deverá permitir reconstruir o ambiente.

Objetivo:

```text
Hardware
   ↓
Linux
   ↓
OpenVCP Installer
   ↓
OpenVCP
   ↓
Configuration
   ↓
Cluster
   ↓
Workloads
```

O objetivo do GitOps é minimizar:

```text
Configuration Drift
```

e permitir reconstrução automatizada.

---

# 46. Configuration Drift

O OpenVCP deverá detectar diferenças entre:

```text
Git Desired State
```

e:

```text
Runtime State
```

Exemplo:

```text
Git:
VM memory = 8192 MB

Runtime:
VM memory = 16384 MB
```

O sistema deverá identificar:

```text
DRIFT DETECTED
```

e registrar o evento.

---

# 47. Observabilidade

Alterações realizadas pelo reconciler deverão gerar eventos.

Exemplo:

```text
GitOps reconciliation started

Resource:
vm/openvcp-vm01

Desired:
CPU=4
Memory=8192

Current:
CPU=4
Memory=16384

Action:
Update memory

Status:
SUCCESS
```

---

# 48. Política de mudanças

Alterações críticas deverão exigir revisão.

Exemplos:

```text
Storage
Networking
Cluster
Authentication
RBAC
Security
Kernel
Incus
Database
API
Appliance
Upgrade
```

---

# 49. CODEOWNERS

O repositório deverá possuir:

```text
.github/CODEOWNERS
```

Exemplo:

```text
/backend/       @rsdenck
/frontend/      @rsdenck
/agent/         @rsdenck
/terraform/     @rsdenck
/appliance/     @rsdenck
/docs/          @rsdenck
/.github/       @rsdenck
```

A política poderá ser expandida conforme novos mantenedores sejam adicionados.

---

# 50. Issues

Issues deverão ser utilizadas para:

```text
Bug
Feature
Enhancement
Security
Documentation
Architecture
Infrastructure
```

Exemplo:

```text
[FEATURE] Add VM migration
[BUG] Incus agent loses connection
[SECURITY] Harden API authentication
[DOCS] Document storage architecture
```

---

# 51. GitHub Project

O projeto poderá utilizar GitHub Projects para:

```text
Backlog
Planning
Development
Testing
Release
Roadmap
```

Fluxo:

```text
Backlog
   ↓
Ready
   ↓
In Progress
   ↓
Review
   ↓
Testing
   ↓
Done
```

---

# 52. Automação

Sempre que possível:

```text
Manual operation
       ↓
Script
       ↓
Automation
       ↓
GitOps
```

Uma operação realizada repetidamente deverá ser candidata à automação.

---

# 53. Scripts

Scripts administrativos deverão estar em:

```text
scripts/
```

Exemplos:

```text
scripts/bootstrap.sh
scripts/build.sh
scripts/test.sh
scripts/release.sh
scripts/install.sh
scripts/dev-environment.sh
```

Scripts deverão ser:

```text
idempotentes
documentados
versionados
testáveis
```

---

# 54. Makefile

O projeto deverá possuir comandos padronizados.

Exemplo:

```bash
make build
make test
make lint
make security
make package
make appliance
make release
```

Objetivo:

```text
Developer
    ↓
make build
    ↓
mesmo processo
    ↓
CI
```

---

# 55. Bootstrap do repositório

O sysadmin deverá autenticar primeiro:

```bash
gh auth login
```

Verificar:

```bash
gh auth status
```

Configurar integração Git:

```bash
gh auth setup-git
```

Clonar:

```bash
git clone https://github.com/rsdenck/openvcp.git
```

Entrar:

```bash
cd openvcp
```

Verificar:

```bash
git remote -v
git status
git branch -a
```

---

# 56. Primeiro versionamento

Após criação/atualização dos arquivos:

```bash
git status
```

Adicionar:

```bash
git add .
```

Verificar:

```bash
git diff --cached
```

Commit:

```bash
git commit -m "chore(repo): initialize OpenVCP repository"
```

Push:

```bash
git push -u origin main
```

---

# 57. Verificação final

Depois do push:

```bash
git status
git log --oneline --decorate --graph -20
git remote -v
```

Verificar no GitHub:

```text
Repository
├── Code
├── Issues
├── Pull requests
├── Actions
├── Security
└── Releases
```

---

# 58. Regra de ouro

O OpenVCP deverá seguir:

```text
NO UNTRACKED INFRASTRUCTURE
NO UNTRACKED CONFIGURATION
NO UNTRACKED DEPLOYMENT
NO UNTRACKED RELEASE
NO SECRETS IN GIT
NO MANUAL PRODUCTION CHANGES WITHOUT RECORD
```

Ou, de forma resumida:

> **If it matters, version it.**

---

# 59. Arquitetura GitOps definitiva

```text
                         GitHub
                           │
                    Source of Truth
                           │
             ┌─────────────┴─────────────┐
             │                           │
        Pull Request                  Release
             │                           │
             ▼                           ▼
       GitHub Actions              GitHub Release
             │                           │
     ┌───────┼────────┐          ┌───────┼────────┐
     │       │        │          │       │        │
   Build   Test    Security     ISO     CLI     Images
     │       │        │          │       │        │
     └───────┼────────┘          └───────┼────────┘
             │                           │
             ▼                           ▼
         Artifacts                 Distribution
             │
             ▼
       OpenVCP Appliance
             │
             ▼
       Spring Boot Control Plane
             │
             ▼
        OpenVCP Agent
             │
             ▼
           Incus
       ┌─────┴─────┐
       │           │
      QEMU        LXC
       │           │
       VM      Containers
```

---

# 60. Estado desejado

O objetivo final é que um ambiente OpenVCP possa ser descrito de forma declarativa:

```text
Git Repository
       │
       ▼
Desired State
       │
       ▼
OpenVCP
       │
       ▼
Cluster
       │
       ├── Hosts
       ├── Storage
       ├── Networks
       ├── VMs
       ├── Containers
       ├── Projects
       ├── Tenants
       └── Policies
```

O OpenVCP deverá transformar o Git em uma camada de controle operacional, mantendo o **Incus como engine de execução** e o **OpenVCP como plataforma de gerenciamento, abstração, automação e operação**.

---

# 61. Princípio final

O GitOps do OpenVCP não deve ser apenas um mecanismo de CI/CD.

Ele deverá ser parte fundamental da arquitetura da plataforma:

```text
Git
 │
 ├── Source Code
 ├── Configuration
 ├── Infrastructure
 ├── Policies
 ├── Documentation
 ├── Tests
 ├── Automation
 └── Desired State
          │
          ▼
       OpenVCP
          │
          ▼
        Incus
          │
          ▼
     Infrastructure
```

**Git é a fonte de verdade.**

**OpenVCP é o plano de gerenciamento.**

**Incus é o engine de execução.**

**GitOps é o mecanismo de convergência entre estado desejado e estado real.**
