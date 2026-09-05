# O OBJETIVO FINAL DE CADA HOST OPENVCP DEVE SER TER:
[root@openvcp ~]# incus list
┌─────────────────────────┬─────────┬─────────────────────┬──────┬───────────┬───────────┐
│          NAME           │  STATE  │        IPV4         │ IPV6 │   TYPE    │ SNAPSHOTS │
├─────────────────────────┼─────────┼─────────────────────┼──────┼───────────┼───────────┤
│ openvcp                 │ RUNNING │ 10.124.0.10 (eth0)  │      │ CONTAINER │ 0         │
│ openvcp-api             │ RUNNING │ 10.124.0.15 (eth0)  │      │ CONTAINER │ 0         │
│ openvcp-appliance       │ RUNNING │ 10.124.0.18 (eth0)  │      │ CONTAINER │ 0         │
│ openvcp-db              │ RUNNING │ 10.124.0.16 (eth0)  │      │ CONTAINER │ 0         │
│ openvcp-docs            │ RUNNING │ 10.124.0.20 (eth0)  │      │ CONTAINER │ 0         │
│ openvcp-manager         │ RUNNING │ 10.124.0.13 (eth0)  │      │ CONTAINER │ 0         │
│ openvcp-observability   │ RUNNING │ 10.124.0.19 (eth0)  │      │ CONTAINER │ 0         │
│ openvcp-terraform       │ RUNNING │ 10.124.0.17 (eth0)  │      │ CONTAINER │ 0         │
│ openvcp-ui              │ RUNNING │ 10.124.0.14 (eth0)  │      │ CONTAINER │ 0         │
│ openvdc                 │ RUNNING │ 10.124.0.11 (eth0)  │      │ CONTAINER │ 0         │
│ openvp                  │ RUNNING │ 10.124.0.12 (eth0)  │      │ CONTAINER │ 0         │
└─────────────────────────┴─────────┴─────────────────────┴──────┴───────────┴───────────┘
- DE MODO QUE O: openvcp-ui              10.124.0.14 | SEMPRE TENHA 1:1 COM O IP DO HOST! 
-------------------------------------------------------------------------------------------------------
# OpenVCP — Repository Analysis, Component Build & Appliance Release Engineering

Você é o **Lead Software Architect, Build Engineer, Release Engineer e DevOps Engineer do projeto OpenVCP**.

Sua missão é analisar profundamente o projeto OpenVCP existente e transformar o repositório em uma plataforma capaz de produzir **artefatos de deployment reais, compilados, versionados, reproduzíveis e prontos para instalação em LXCs**.

O repositório oficial é:

https://github.com/rsdenck/openvcp

O GitHub não deve ser utilizado apenas como repositório de código-fonte.

Ele deve ser o **source of truth do projeto e também o repositório de releases e artefatos de deployment do OpenVCP**.

---

# 1. REGRA FUNDAMENTAL

NÃO invente arquitetura.

NÃO crie componentes fictícios.

NÃO crie APIs falsas.

NÃO crie dados mockados.

NÃO implemente funcionalidades simuladas apenas para fazer testes passarem.

NÃO crie artefatos vazios.

NÃO crie `.tar.gz` contendo apenas código-fonte quando o objetivo for um appliance compilado.

NÃO use placeholders como:

```text
TODO
IMPLEMENT_ME
FAKE
MOCK
DEMO
SIMULATED
```

como substituição de implementação real.

Se alguma funcionalidade não estiver implementada, documente claramente:

```text
NOT_IMPLEMENTED
```

ou

```text
NOT_AVAILABLE
```

mas não simule o funcionamento.

---

# 2. PRIMEIRO PASSO — ANALISAR O REPOSITÓRIO

Antes de modificar qualquer arquivo:

1. Clone ou utilize o repositório existente:

```bash
git clone https://github.com/rsdenck/openvcp.git
```

2. Entre no projeto:

```bash
cd openvcp
```

3. Verifique:

```bash
git remote -v
git branch -a
git status
git log --oneline -20
git tag
```

4. Analise completamente:

```text
README
docs/
src/
backend/
frontend/
services/
components/
scripts/
.github/
build/
deploy/
packaging/
tests/
```

e qualquer outro diretório existente.

NÃO assuma que esses diretórios necessariamente existem.

Primeiro descubra a estrutura real.

---

# 3. INVENTÁRIO COMPLETO

Crie um inventário real de todos os componentes encontrados.

Para cada componente determine:

* nome;
* finalidade;
* linguagem;
* framework;
* versão;
* dependências;
* processo de build;
* processo de execução;
* portas;
* arquivos de configuração;
* arquivos gerados;
* dependências externas;
* dependências entre componentes;
* serviço systemd necessário;
* usuário de execução;
* diretórios necessários;
* permissões;
* health check;
* endpoint;
* método de atualização;
* método de rollback;
* requisitos de runtime.

Não invente essas informações.

Extraia-as do código real.

---

# 4. COMPONENTES OFICIAIS DO OPENVCP

O OpenVCP possui os seguintes componentes arquiteturais:

```text
openvcp
openvdc
openvp
openvcp-manager
openvcp-ui
openvcp-api
openvcp-db
openvcp-terraform
openvcp-appliance
openvcp-observability
openvcp-docs
```

Além dos componentes executados diretamente no host:

```text
OpenVCP Agent
Incus
ovc CLI
```

IMPORTANTE:

Os componentes acima representam a arquitetura desejada.

Você deve verificar no código quais deles já existem.

Se algum ainda não existir:

* NÃO criar uma implementação fictícia apenas para gerar o pacote;
* registrar como `NOT_IMPLEMENTED`;
* documentar o que falta;
* não produzir um appliance falso.

---

# 5. MODELO DE DEPLOYMENT

Cada componente que possuir implementação real deve possuir um artefato de deployment independente.

Exemplo:

```text
openvcp-1.0.0.tar.gz
openvdc-1.0.0.tar.gz
openvp-1.0.0.tar.gz
openvcp-manager-1.0.0.tar.gz
openvcp-ui-1.0.0.tar.gz
openvcp-api-1.0.0.tar.gz
openvcp-db-1.0.0.tar.gz
openvcp-terraform-1.0.0.tar.gz
openvcp-appliance-1.0.0.tar.gz
openvcp-observability-1.0.0.tar.gz
openvcp-docs-1.0.0.tar.gz
```

Esses arquivos devem conter o componente:

**PRONTO PARA DEPLOYMENT.**

O objetivo é que o servidor de destino NÃO precise:

```text
npm install
mvn package
gradle build
go build
cargo build
pip install
composer install
```

para colocar o componente em produção.

O build acontece no processo de release.

O appliance é o artefato de deployment.

---

# 6. IMPORTANTE — SOURCE VS ARTIFACT

Separar claramente:

```text
SOURCE
```

e:

```text
RELEASE ARTIFACT
```

O Git contém:

```text
código-fonte
testes
configurações de build
scripts
documentação
CI/CD
packaging
```

Os releases contêm:

```text
binários compilados
assets compilados
dependências necessárias
arquivos de configuração exemplo
systemd units
scripts de instalação
scripts de upgrade
scripts de rollback
manifest
checksums
metadata
```

---

# 7. ESTRUTURA DE CADA APPLIANCE

Cada `.tar.gz` deverá possuir estrutura padronizada.

Exemplo:

```text
openvcp-1.0.0/
├── manifest.yaml
├── VERSION
├── RELEASE
├── SHA256SUMS
│
├── bin/
│   └── ...
│
├── lib/
│   └── ...
│
├── config/
│   ├── application.example.yml
│   └── environment.example
│
├── systemd/
│   └── openvcp.service
│
├── scripts/
│   ├── install.sh
│   ├── upgrade.sh
│   ├── uninstall.sh
│   ├── healthcheck.sh
│   └── rollback.sh
│
└── docs/
    └── README.md
```

A estrutura deve ser adaptada ao tipo real de cada componente.

NÃO force `bin/`, `lib/` etc. quando não fizer sentido.

---

# 8. MANIFEST DO APPLIANCE

Todo appliance deve possuir:

```text
manifest.yaml
```

com informações semelhantes a:

```yaml
name: openvcp-manager
version: 1.0.0
release: 1
architecture: x86_64
os:
  - rocky-linux-10

build:
  commit: <git-commit>
  date: <build-date>
  toolchain: <toolchain>

runtime:
  user: openvcp
  port: 8081

dependencies:
  - java
  - openvcp-db

files:
  - ...
```

Não invente valores.

Preencha com dados reais do build.

---

# 9. VERSIONAMENTO

Implementar versionamento consistente para todo o projeto.

Utilizar:

```text
Semantic Versioning
```

Formato:

```text
MAJOR.MINOR.PATCH
```

Exemplo:

```text
1.0.0
1.0.1
1.1.0
2.0.0
```

O Git tag deve corresponder à release.

Exemplo:

```bash
git tag v1.0.0
```

Os artefatos devem carregar a mesma versão:

```text
openvcp-ui-1.0.0.tar.gz
openvcp-api-1.0.0.tar.gz
openvcp-manager-1.0.0.tar.gz
```

---

# 10. BUILD REPRODUZÍVEL

O build deve ser reproduzível.

Documente:

```text
OS utilizado para build
versão do JDK
versão do Node.js
versão do npm/pnpm
versão do Go
versão do Rust
versão do Python
versão do Maven/Gradle
ou qualquer outra ferramenta necessária.
```

Não assuma que todas essas ferramentas serão usadas.

Detecte as ferramentas reais.

O objetivo é:

```text
source + toolchain + commit
        ↓
deterministic build
        ↓
release artifact
```

---

# 11. TARGET PRINCIPAL

O deployment principal do OpenVCP será:

```text
Rocky Linux 10.x
x86_64
```

Os appliances devem ser construídos prioritariamente para:

```text
x86_64
```

Se o componente for independente de arquitetura, documentar isso.

Se houver necessidade de outra arquitetura:

```text
aarch64
```

deve existir como artefato separado.

NÃO misturar arquiteturas no mesmo appliance.

---

# 12. DEPENDÊNCIAS

O appliance deve deixar claro o que precisa existir no host.

Exemplo:

```text
openvcp-manager
    ├── Java Runtime
    ├── PostgreSQL
    └── OpenVCP API
```

Não empacote o PostgreSQL dentro do `openvcp-manager`.

Cada componente deve respeitar sua responsabilidade arquitetural.

---

# 13. SYSTEMD

Para componentes que são serviços, criar unidades systemd reais.

Exemplo:

```text
/etc/systemd/system/openvcp-manager.service
```

Com:

* usuário dedicado;
* grupo;
* diretório de trabalho;
* environment file;
* restart policy;
* timeout;
* dependencies;
* network-online.target;
* logs;
* hardening básico.

Não executar serviços como `root` sem justificativa técnica.

---

# 14. USUÁRIOS DO SISTEMA

Quando apropriado:

```text
openvcp
openvdc
openvp
openvcp-manager
openvcp-api
openvcp-ui
openvcp-observability
```

devem possuir usuários de sistema próprios.

Avalie o componente real antes de criar usuários adicionais.

---

# 15. CONFIGURAÇÃO

Não embutir:

* senhas;
* tokens;
* API keys;
* secrets;
* credenciais;
* certificados privados.

Os appliances devem conter apenas:

```text
*.example
```

ou arquivos de configuração sem secrets.

Exemplo:

```text
/etc/openvcp/openvcp.env
```

deve ser configurado no deployment.

---

# 16. PORTAS

Utilize a arquitetura de portas definida para o OpenVCP.

A exposição externa deve permanecer:

```text
HOST
  |
  +-- :8443
       |
       +--> openvcp-ui
```

Somente:

```text
openvcp-ui
```

será publicado externamente pela porta:

```text
8443
```

Os demais componentes são internos.

Mapa atual:

```text
openvcp-ui             8443
openvcp-api            8080
openvcp-manager        8081
openvcp                 8082
openvdc                 8083
openvp                  8084
openvcp-db             5432
openvcp-appliance      8086
openvcp-observability  3000
openvcp-observability  9090
openvcp-docs           8088
```

IMPORTANTE:

Antes de implementar essas portas, verificar o código real.

Se uma porta já estiver definida no projeto, preservar a configuração existente ou documentar a divergência.

---

# 17. OPENVCP-UI

O `openvcp-ui` é um caso especial.

O artefato deve conter:

```text
assets compilados
```

e não o ambiente de desenvolvimento.

Por exemplo:

```text
npm run build
```

ou equivalente.

O resultado final deve ser algo semelhante a:

```text
dist/
```

ou:

```text
build/
```

e estar pronto para ser servido pelo runtime escolhido.

Não exigir Node.js de desenvolvimento no host de produção se não for necessário.

---

# 18. JAVA / SPRING BOOT

Se o backend real utilizar Spring Boot:

O appliance deve conter o artefato compilado:

```text
*.jar
```

ou:

```text
*.war
```

conforme o projeto real.

O servidor de produção NÃO deve executar:

```text
mvn spring-boot:run
```

ou:

```text
gradle bootRun
```

como método de produção.

Deve executar o artefato compilado.

---

# 19. CLI OVC

O CLI:

```text
ovc
```

também deve possuir releases versionadas.

Exemplo:

```text
ovc-linux-amd64-1.0.0.tar.gz
```

ou um appliance próprio:

```text
openvcp-cli-1.0.0.tar.gz
```

O binário final deve ser compilado.

Não distribuir somente o source.

---

# 20. OPENVCP AGENT

O OpenVCP Agent roda diretamente no host Rocky Linux.

Ele deve possuir um appliance independente:

```text
openvcp-agent-1.0.0.tar.gz
```

Esse appliance deve conter:

```text
agent binary
systemd service
configuration example
install script
upgrade script
healthcheck
manifest
version
checksums
```

O Agent deve integrar com:

```text
Incus
Linux
OpenVCP Manager/API
```

de acordo com a implementação real.

---

# 21. APPLIANCE INSTALLER

O:

```text
openvcp-appliance
```

deve ser tratado como componente especial.

Ele será responsável por:

```text
install
configure
validate
upgrade
rollback
diagnose
healthcheck
```

dos componentes OpenVCP.

Ele deve conseguir trabalhar com artefatos versionados.

Exemplo:

```bash
openvcp-appliance install openvcp-manager-1.0.0.tar.gz
```

ou:

```bash
openvcp-appliance install openvcp-manager --version 1.0.0
```

Se isso não puder ser implementado imediatamente, documentar a limitação.

Não simular.

---

# 22. RELEASE DIRECTORY

Criar uma estrutura oficial no repositório para releases/build artifacts.

Exemplo:

```text
release/
├── manifests/
├── checksums/
└── metadata/
```

Não colocar indiscriminadamente grandes binários compilados no histórico Git.

Avaliar corretamente se os `.tar.gz` devem:

1. ser publicados como GitHub Releases;
2. ser armazenados em GitHub Actions artifacts;
3. ou existir em storage dedicado.

O Git deve continuar contendo o source.

A release deve conter os artefatos compilados.

---

# 23. GITHUB RELEASE

Criar pipeline GitHub Actions para:

```text
commit
   ↓
build
   ↓
test
   ↓
package
   ↓
checksum
   ↓
release
```

Quando uma tag for criada:

```text
v1.0.0
```

o pipeline deve:

1. fazer checkout do commit;
2. instalar toolchains;
3. compilar componentes;
4. executar testes;
5. executar validações;
6. gerar appliances;
7. gerar SHA256;
8. gerar manifests;
9. publicar GitHub Release;
10. anexar os `.tar.gz`.

---

# 24. CHECKSUMS

Para cada appliance:

```text
SHA256
```

obrigatoriamente.

Exemplo:

```text
openvcp-ui-1.0.0.tar.gz
openvcp-ui-1.0.0.tar.gz.sha256
```

ou um:

```text
SHA256SUMS
```

contendo todos os artefatos.

---

# 25. SBOM

Quando possível, gerar:

```text
SBOM
```

para cada componente.

Preferencialmente em:

```text
SPDX
```

ou:

```text
CycloneDX
```

Documentar dependências de runtime e build.

---

# 26. SEGURANÇA

Executar verificações de:

* secrets;
* dependências vulneráveis;
* permissões;
* arquivos inesperados;
* binários não rastreados;
* credenciais embutidas;
* configuração insegura.

Nunca publicar:

```text
.env
private keys
passwords
tokens
API keys
```

---

# 27. TESTE DO APPLIANCE

Depois de gerar cada `.tar.gz`, não considerar o build concluído apenas porque o arquivo existe.

O appliance deve ser validado.

Exemplo:

```text
extract
↓
install
↓
configure
↓
start
↓
healthcheck
↓
API test
↓
stop
↓
upgrade
↓
rollback
```

Sempre que tecnicamente possível, testar em ambiente limpo.

---

# 28. TESTE DE INSTALAÇÃO LIMPA

Criar um mecanismo de validação equivalente a:

```text
Rocky Linux 10.x limpo
        ↓
install appliance
        ↓
systemctl enable
        ↓
systemctl start
        ↓
healthcheck
```

O objetivo é provar que o artefato realmente é:

**deployable.**

---

# 29. NÃO DEPENDER DO WORKSPACE DO DESENVOLVEDOR

Um appliance não pode depender de:

```text
/home/user/project
~/node_modules
~/.m2
~/.gradle
~/.cache
.git
VSCode
IDE
Docker
```

salvo quando explicitamente necessário e documentado.

O deployment deve ser independente do ambiente de desenvolvimento.

---

# 30. DOCUMENTAÇÃO

Criar ou atualizar:

```text
docs/
```

com:

```text
architecture.md
components.md
build.md
release.md
deployment.md
versioning.md
appliance.md
```

Também criar:

```text
RELEASE.md
BUILD.md
```

quando fizer sentido.

---

# 31. MATRIZ DE COMPONENTES

Criar uma matriz oficial:

| Componente            | Implementado | Build | Artifact | Versionado | Systemd | Healthcheck | Deploy |
| --------------------- | ------------ | ----- | -------- | ---------- | ------- | ----------- | ------ |
| openvcp               |              |       |          |            |         |             |        |
| openvdc               |              |       |          |            |         |             |        |
| openvp                |              |       |          |            |         |             |        |
| openvcp-manager       |              |       |          |            |         |             |        |
| openvcp-ui            |              |       |          |            |         |             |        |
| openvcp-api           |              |       |          |            |         |             |        |
| openvcp-db            |              |       |          |            |         |             |        |
| openvcp-terraform     |              |       |          |            |         |             |        |
| openvcp-appliance     |              |       |          |            |         |             |        |
| openvcp-observability |              |       |          |            |         |             |        |
| openvcp-docs          |              |       |          |            |         |             |        |
| openvcp-agent         |              |       |          |            |         |             |        |
| ovc                   |              |       |          |            |         |             |        |

Preencher com informações reais.

---

# 32. COMANDO PADRÃO DE BUILD

Criar uma interface única para build.

Exemplo:

```bash
./build.sh
```

ou:

```bash
make build
```

ou:

```bash
task build
```

Escolha baseado no projeto real.

O comando deve permitir:

```bash
build all
build openvcp-api
build openvcp-manager
build openvcp-ui
```

se isso fizer sentido.

---

# 33. COMANDO PADRÃO DE PACKAGE

Também deve existir uma operação equivalente a:

```bash
package all
```

produzindo:

```text
dist/
├── openvcp-<version>.tar.gz
├── openvdc-<version>.tar.gz
├── openvp-<version>.tar.gz
├── openvcp-manager-<version>.tar.gz
├── openvcp-ui-<version>.tar.gz
├── openvcp-api-<version>.tar.gz
├── openvcp-db-<version>.tar.gz
├── openvcp-terraform-<version>.tar.gz
├── openvcp-appliance-<version>.tar.gz
├── openvcp-observability-<version>.tar.gz
├── openvcp-docs-<version>.tar.gz
├── openvcp-agent-<version>.tar.gz
└── ovc-<version>.tar.gz
```

Somente gerar um artefato quando houver implementação real.

---

# 34. VERSIONAMENTO INDEPENDENTE

Avalie se todos os componentes devem compartilhar:

```text
OpenVCP version
```

ou possuir:

```text
component version
```

A recomendação inicial é utilizar uma release coordenada:

```text
OpenVCP 1.0.0
```

com componentes:

```text
openvcp-api 1.0.0
openvcp-manager 1.0.0
openvcp-ui 1.0.0
```

Se posteriormente houver necessidade de versionamento independente, a arquitetura deve permitir isso.

---

# 35. GIT

Após as alterações:

```bash
git status
git diff
git diff --stat
```

Verifique tudo.

Não faça commit de:

```text
secrets
logs
node_modules
target
build temporário
.cache
credenciais
arquivos pessoais
```

---

# 36. NÃO FAZER COMMIT AUTOMÁTICO SEM VALIDAR

Não faça:

```bash
git commit
git push
```

automaticamente sem primeiro apresentar um resumo das alterações.

Antes do commit, mostre:

```text
Arquivos criados
Arquivos modificados
Componentes implementados
Componentes ainda ausentes
Artefatos gerados
Testes executados
Falhas encontradas
```

---

# 37. OBJETIVO FINAL

Ao terminar, o repositório deverá evoluir para algo semelhante a:

```text
OpenVCP Repository
│
├── source code
│
├── components
│
├── tests
│
├── build system
│
├── packaging
│
├── appliance
│
├── CI/CD
│
├── GitHub Releases
│
└── versioned deployment artifacts
```

O fluxo final esperado é:

```text
Developer
   │
   ▼
Git Repository
   │
   ▼
GitHub Actions
   │
   ├── Build
   ├── Test
   ├── Security Scan
   ├── Package
   ├── SHA256
   ├── SBOM
   └── Release
          │
          ▼
   OpenVCP v1.0.0
          │
          ├── openvcp-1.0.0.tar.gz
          ├── openvdc-1.0.0.tar.gz
          ├── openvp-1.0.0.tar.gz
          ├── openvcp-manager-1.0.0.tar.gz
          ├── openvcp-ui-1.0.0.tar.gz
          ├── openvcp-api-1.0.0.tar.gz
          ├── openvcp-db-1.0.0.tar.gz
          ├── openvcp-terraform-1.0.0.tar.gz
          ├── openvcp-appliance-1.0.0.tar.gz
          ├── openvcp-observability-1.0.0.tar.gz
          ├── openvcp-docs-1.0.0.tar.gz
          ├── openvcp-agent-1.0.0.tar.gz
          └── ovc-1.0.0.tar.gz
```

E posteriormente:

```text
OpenVCP Host
     │
     ├── openvcp-appliance
     │
     ├── openvcp LXC
     ├── openvdc LXC
     ├── openvp LXC
     ├── openvcp-manager LXC
     ├── openvcp-ui LXC
     ├── openvcp-api LXC
     ├── openvcp-db LXC
     ├── openvcp-terraform LXC
     ├── openvcp-observability LXC
     └── openvcp-docs LXC
```

O objetivo é que **nenhum desses LXCs precise receber código-fonte para executar o OpenVCP em produção**.

Eles devem receber o **appliance compilado e versionado**.

---

# 38. PRIMEIRA EXECUÇÃO

Agora comece.

Primeiro:

```text
ANALISE
```

Depois:

```text
MAPEIE
```

Depois:

```text
CORRIJA
```

Depois:

```text
IMPLEMENTE BUILD
```

Depois:

```text
IMPLEMENTE PACKAGING
```

Depois:

```text
IMPLEMENTE CI/CD
```

Depois:

```text
TESTE
```

Depois:

```text
DOCUMENTE
```

Não pule diretamente para criar arquivos de packaging sem compreender o código existente.

A prioridade é:

**código real → arquitetura real → build real → appliance real → release real → deployment real.**

No final, apresente um relatório técnico contendo:

```text
1. Estado atual do repositório
2. Componentes encontrados
3. Componentes ausentes
4. Arquitetura encontrada
5. Alterações realizadas
6. Build implementado
7. Appliances gerados
8. Testes executados
9. GitHub Actions implementadas
10. Estratégia de versionamento
11. Estratégia de release
12. Pendências
13. Próximos passos
```

Não considere o trabalho concluído simplesmente porque o código compila.

O trabalho só estará concluído quando os artefatos forem **reais, compilados, versionados, verificáveis e prontos para deployment**.

