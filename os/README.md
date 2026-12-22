# OpenVCP OS standalone appliance

O objetivo é operar o plano de controle e o compute na mesma instalação OpenVCP OS x86_64. A base de pacotes é Alpine Linux, mas a identidade exposta pelo appliance é OpenVCP OS. A montagem de laboratório combina o Manager e o agente Go, o Engine Rust, PostgreSQL 17, a console React servida por nginx, OpenRC e a [CLI ovc](https://github.com/OpenVCP/ovc). Não existe dependência de um Manager remoto. Os componentes de terceiros preservam suas interfaces, licenças e identificação técnica.

## Identidade do sistema

O appliance utiliza os mecanismos Alpine necessários para APK, OpenRC, musl e compatibilidade de pacotes. A camada de apresentação do sistema usa identidade OpenVCP OS em `/etc/os-release`, hostname, console, motd, perfil de shell, bootloader e artefatos de instalação. A origem Alpine permanece documentada para transparência de segurança e manutenção.

## O que a CI monta

O workflow native.yml compila os programas e a console no Alpine 3.23. O job standalone reúne somente os arquivos de staging, excluindo o restante do checkout. O artefato de desenvolvimento standalone expira após três dias.

| Arquivo | Uso |
|---|---|
| openvcp-rootfs.tar.gz | Árvore de arquivos do perfil, sem PID 1 de teste, sem chaves pessoais e sem banco inicializado |
| vmlinuz-openvcp | Kernel da execução selecionada, de referência ou próprio |
| initramfs-openvcp | Inicialização do perfil persistente com o [instalador UEFI](installer/README.md) e kernel próprio |
| initramfs-openvcp-test | Sistema descartável de validação em RAM |
| ovsh-installer | Instalador textual de recuperação, não utilizado no boot gráfico |
O initramfs executa somente o early boot. O instalador gráfico é carregado do
ambiente Live `openvcp-installer.squashfs` através de `switch_root`, Xorg, Xinit,
Openbox e `ovsh-installer-gui`. O artefato Live é obrigatório na ISO e sua
assinatura SHA-256 participa do manifesto de build.

O rootfs standalone cria o usuário administrativo inicial `openvcp` e configura `/usr/bin/ovsh` como shell administrativa do appliance. A senha continua sendo definida no instalador e não existe credencial padrão.

## Validação Alpine via Podman

O check do kernel pode ser executado em um container Alpine 3.23 descartável. O diretório do código é montado somente para leitura e a saída precisa apontar para um diretório novo.

```text
sh os/kernel/podman-check.sh /tmp/openvcp-kernel-alpine-check
```

Para compilar o kernel e os módulos dentro do mesmo ambiente Alpine:

```text
OPENVCP_KERNEL_MODE=build OPENVCP_KERNEL_SCRATCH=/mnt/DATA02/openvcp-kernel-scratch \
  sh os/kernel/podman-check.sh /mnt/DATA02/openvcp-kernel-alpine-build
```

Esse procedimento instala `bison`, `flex`, compiladores e as demais ferramentas de Kbuild apenas dentro do container. Ele não altera o kernel, o bootloader, as VMs ou o storage do host Proxmox.
| SHA256SUMS | Verificação contra corrupção após o download |

O nome do arquivo de boot é independente da versão compilada. O workflow native.yml isolado testa o kernel LTS de referência extraído de APK verificado do Alpine. Em pushes do perfil de kernel, kernel.yml compila a imagem e os módulos antes de chamar native.yml com custom_kernel habilitado. Nessa execução o rootfs contém /etc/openvcp/kernel-release, /boot/config-openvcp e /lib/modules para a versão própria. O teste compara uname com a versão esperada e verifica o suporte KVM e os dois módulos de CPU sem carregá-los. O arquivo SHA256SUMS não constitui uma assinatura de release.

## Instalação persistente

O [instalador offline](installer/README.md) constrói um disco RAW novo para uma VM UEFI. O assistente do primeiro boot exige um código gerado por instalação. O estado reside em ext4. Use o artefato com kernel próprio e mantenha o código fora do repositório.

O passo a passo que acompanha a ISO está em [iso/INSTALL.md](iso/INSTALL.md). Depois do bootstrap persistente, o Nginx termina TLS na porta 443 e a console fica disponível em `https://IP_CONFIGURADO`.

## ISO instalável

A imagem óptica `openvcp-0.1.0-x86_64-installer.iso` apresenta no GRUB as opções de instalar no disco, executar diagnóstico de hardware ou entrar em recuperação. A primeira opção abre o instalador persistente do `ovsh-installer`. O fluxo exige um disco físico identificado, confirmação literal, senha do usuário `openvcp`, cria GPT, EFI, raiz ext4, rootfs, kernel, initramfs e bootloader UEFI.

Para montar a ISO no Ubuntu x86_64, use os pacotes grub-pc-bin, grub-efi-amd64-bin, xorriso e mtools em um ambiente de build. Extraia o artefato de laboratório de origem confiável em `out/`. O diretório de saída deve ser novo. Os testes requerem qemu-system-x86, seabios e ovmf. Passe o caminho absoluto do firmware para incluir o boot UEFI.

```sh
sh os/iso/build.sh out iso
sh tests/alpine/iso-boot.sh iso /usr/share/OVMF/OVMF_CODE_4M.fd
```

Na CI, execute `kernel.yml` com `compile=true` ou invoque `native.yml` com `kernel_run` apontando para uma execução bem-sucedida do kernel na mesma organização e repositório. Antes de reutilizar o kernel, confira se a revisão de os/kernel é a pretendida. A CI valida origem, branch, tipo de evento e resultado do workflow. A imagem só é enviada ao Actions após validação de BIOS e UEFI em emulação. O artefato `openvcp-installer-iso-x86_64` expira após três dias. O teste não cobre Secure Boot.

## Reproduzir o boot de laboratório

Em máquina de teste x86_64 com Docker, extraia o artefato em out/ na raiz do checkout e execute o comando abaixo. A instalação de pacotes ocorre dentro do contêiner de teste. O guest não recebe discos, placas de rede, acesso ao armazenamento do host ou /dev/kvm.

```sh
docker run --rm -v "$PWD/out:/out:ro" -v "$PWD/tests/alpine/boot.sh:/boot.sh:ro" alpine:3.23 \
  sh -ec 'apk add --no-cache qemu-system-x86_64 && sh /boot.sh'
```

O PID 1 de teste monta os sistemas de arquivos em memória, habilita loopback, confere a identidade, executa `ovc version` e `ovc metrics`, inicia PostgreSQL via socket com peer, aplica apenas as tabelas necessárias ao Manager e cria uma chave efêmera. Não inclui a migration de credenciais iniciais. O teste executa o Manager sem root, consulta `ovc health`, testa uma sessão administrativa temporária, verifica o título da console e desliga. O marcador esperado é `Openvcp standalone boot passed`. Os dados são perdidos ao desligar.
O initramfs de diagnóstico, também usado pela ISO de laboratório, inclui o auxiliar de teste `session-probe`. Ele gera uma senha aleatória somente em RAM e a fornece pelo pseudoterminal de `ovc auth login`. O teste confere a sessão 0600, a ordenação e o limite das tarefas, eventos e auditoria. Ao retirar ADMIN exige HTTP 403 na mesma sessão, depois confirma o logout. O marcador é `Openvcp authenticated CLI and RBAC passed`. O arquivo openvcp-rootfs.tar.gz é gerado antes da inclusão do auxiliar e do init de teste.

O teste inicia um agente matriculado no mesmo appliance. O Manager e o agente usam gRPC em loopback com mTLS, autoridades certificadoras distintas e chaves temporárias em RAM. O teste exige que `ovc ns list --output json` mostre o nó ONLINE com medições de CPU, memória e disco. O marcador esperado é `Openvcp mTLS inventory passed`. Esse cenário não cobre comunicação entre máquinas ou capacidade alocável pelo scheduler. O laboratório não mantém contas administrativas. A criação de usuários, emissão segura de certificados locais, persistência, bootloader e recuperação precisam de bootstrap próprio antes de uma instalação real. Não grave esses arquivos diretamente em discos de produção.

### Serviços OpenRC

No ramdisk, o PID 1 de diagnóstico prepara as dependências e executa os níveis sysinit, boot e default do OpenRC. O PostgreSQL 17 inicia antes da criação do esquema e aceita apenas conexões por socket local. O OpenRC verifica o estado de postgresql, nginx, openvcp-manager e openvcp-agent-native. O nginx usa o PID em `/run/nginx/nginx.pid`.

O teste reinicia o Manager e o agente, aguarda um novo heartbeat e reutiliza a sessão para consultar auditoria. Depois encerra nginx, agente, Manager e banco nessa ordem. O marcador esperado é `Openvcp OpenRC service lifecycle passed`. Esse teste cobre reinício de processos dentro do mesmo boot. A persistência após desligar a máquina ainda precisa ser validada.

## Kernel Openvcp

A receita em kernel/build.sh usa a configuração x86_64 do [aports Alpine 3.23](https://github.com/alpinelinux/aports/tree/0c7d4e98ab3f58d95a8cf57c874473468a64f7af/main/linux-lts), o tarball Linux 6.18 e o patch estável 6.18.68. Os SHA-512 dos três insumos estão fixados em kernel/sources.sha512. A receita aplica o patch estável e o perfil Openvcp, sem reproduzir todos os patches do pacote da distribuição.

O perfil configura a versão 6.18.68-openvcp, o núcleo KVM embutido, os módulos Intel e AMD, aceleração de rede, dispositivos de bloco, bridge, VLAN, cgroups, namespaces e seccomp. O modo check exige a presença de todas as opções após olddefconfig e confere o sufixo efetivo. O modo build compila a imagem e os módulos em outro diretório. Nenhum modo instala o kernel, carrega módulos ou altera GRUB no host.

Em ambiente Alpine de build descartável com as dependências indicadas em .github/workflows/kernel.yml, execute a partir da raiz do repositório, com destinos ainda inexistentes.

```sh
os/kernel/build.sh check /tmp/openvcp-config
JOBS=2 os/kernel/build.sh build /tmp/openvcp-kernel
```

Antes de instalar em disco, testar o initramfs persistente, BIOS/UEFI e recuperação em infraestrutura autorizada. Em seguida verificar acesso a /dev/kvm, inicialização acelerada, parada e reinício de um workload real. A emulação por software não valida aceleração de hardware.

## CLI versionada

A CLI interna fica em `/usr/bin/ovc` no OpenVCP. `ovc mc` administra máquinas e `ovc ct` administra contêineres. As operações exigem identidade local do appliance. A CLI também integra o OpenVCP Backup, identificado por `ID=openvcp-backup`, onde os comandos de computação são recusados. A compilação é restrita a Linux x86_64. Os nomes longos continuam aceitos para scripts existentes.

Use `git submodule update --init cli/openvcp-cli` com acesso a OpenVCP/ovc. Para atualizar, selecione a revisão publicada no submódulo limpo e execute `sh os/alpine/sync-ovc.sh`. Versione o ponteiro e os arquivos gerados juntos. A CI recompõe os fontes pelo histórico da separação e pelo patch gerado, verifica a revisão e os hashes SHA-256. O código da CLI é mantido em OpenVCP/ovc.

O boot de laboratório monta cgroups v2 e exige cpu, memory e pids. Dentro do ramdisk, o usuário openvcp-agent inicia um processo de emulação sem discos ou rede e consulta o monitor com `ovc mc status probe`. A CLI também consulta uma definição LXC parada. O marcador `Openvcp runtime checks passed` é obrigatório. Isso valida o empacotamento dos drivers, sem provar aceleração por hardware ou inicialização de um contêiner.

## Conferência do sistema de arquivos

Antes do boot, a CI executa `python3 tests/alpine/verify_rootfs.py out/openvcp-rootfs.tar.gz`. Para o kernel próprio acrescente `--custom-kernel`. A leitura em fluxo verifica programas, permissões, arquivos essenciais e indícios de estado persistido ou chaves PEM. A exceção para blocos PEM embutidos no GnuTLS exige caminho e SHA-256 exatos do binário Alpine da execução 50572228660. Revise o pacote de origem se mudar. Essa checagem parcial complementa a varredura de segredos e não autentica o artefato.

Para conferir o pacote de kernel antes da montagem, execute `sh tests/alpine/kernel-modules.sh /caminho/do/artefato` com kmod e gzip instalados. O teste resolve os módulos pelo índice do pacote e compara nome e versão de compilação. Não carrega módulos nem comprova aceleração física.

## Boot com aceleração KVM

Use apenas um host Linux x86_64 autorizado para testes, com Python 3.11+, acesso a /dev/kvm e qemu-system-x86_64. Execute como conta de teste sem root em um diretório de artefato confiável, sem permissão de escrita para terceiros. Selecione o artefato de laboratório da execução com kernel próprio. Confira a origem antes do uso, pois SHA256SUMS só detecta corrupção.

```sh
python3 tests/alpine/kvm_boot.py /caminho/do/artefato
```

O processo usa uma vCPU e 2048 MiB, sem discos ou rede. A máquina começa pausada. O teste exige KVM ativo via QMP antes de liberar a CPU e aguarda o marcador de boot do kernel OpenVCP. O prazo de execução é de 180 segundos. Nenhuma VM do gerenciador é cadastrada ou iniciada. Essa evidência vale para o host que executou o teste. A capacidade de iniciar cargas dentro do appliance requer validação separada de virtualização aninhada.

A CI comum executa somente testes do protocolo e dos critérios de sucesso. Ela não recebe acesso a /dev/kvm.

## KVM aninhado e contêiner sem privilégios

Em um host de laboratório autorizado com virtualização aninhada habilitada, siga os pré-requisitos do teste KVM e instale GNU cpio e gzip. Execute sem root e com acesso ao dispositivo KVM.

```sh
python3 tests/alpine/nested_boot.py /caminho/do/artefato
```

O script confere os hashes e acrescenta um arquivo CPIO a uma cópia temporária do initramfs. A primeira VM recebe 2048 MiB e uma vCPU. Somente nela o teste carrega o módulo do fabricante e concede o dispositivo ao usuário de teste openvcp-agent. Esse usuário inicia a segunda VM com 960 MiB da memória da primeira, usando o kernel e o initramfs originais. Ambos os níveis exigem KVM ativo pelo QMP e conclusão do boot pelo console serial. A CLI cria a definição, inicia a VM pelo Engine, pausa e retoma a execução. O Engine confere o tamanho do disco de dados pelo QMP antes de liberar a vCPU. Use uma imagem compilada com a CLI 6a8f160 ou posterior e o Engine correspondente.

Após o desligamento da segunda VM, o teste cria em RAM um rootfs mínimo com BusyBox e usa a CLI local e o Engine com liblxc. Verifica execução com UID 100000 no appliance, memória de 64 MiB, 32 processos e meia CPU. Nenhuma interface externa ou disco do host é conectado.

## Administração local em laboratório

### Máquinas

O administrador provisiona um diretório por imagem em `/usr/share/openvcp/images/IMAGEM` com arquivos regulares `kernel` e `initrd`. O diretório de imagens, o diretório da imagem e os dois arquivos devem pertencer ao root e não admitir escrita por grupo ou outros. Use somente imagens de origem e integridade verificadas. O perfil aceita boot direto com `rdinit=/init` e console serial. O Engine não importa imagens de terceiros.

A conta de execução deve ser não privilegiada, ter acesso ao KVM e possuir os diretórios privados `/run/openvcp/qmp` e `/var/lib/openvcp/machines` com modo 0700. O laboratório prepara esses diretórios dentro do ramdisk. Antes de utilizar fora do laboratório é necessário provisionar a conta e recriar o diretório volátil no boot.

```sh
ovc mc create demo --image alpine --cpu 1 --memory 960 --disk 64
ovc mc start demo
```

A execução é em primeiro plano. Use outro terminal da mesma conta para `ovc mc status demo`, `pause`, `resume` ou `shutdown`. O desligamento solicita ACPI e depende do convidado. O Engine recusa nova definição com o mesmo nome e usa bloqueio de arquivo para evitar duas inicializações simultâneas.

O último argumento de criação é opcional. Neste exemplo são 64 MiB em um arquivo RAW esparso, apresentado por VirtIO. O tamanho não reserva espaço físico. Os arquivos JSON e RAW ficam no diretório de máquinas. No ramdisk, desaparecem quando o appliance desliga. Não há snapshots, migração nem criptografia desse volume.

### Contêineres

O perfil local exige um administrador dentro do appliance. Prepare previamente `/var/lib/openvcp/lxc/NOME/rootfs` com um executável `/init`. O diretório do contêiner e seus ancestrais pertencem ao root, sem escrita para grupo ou outros. O rootfs usa UID e GID iniciais 100000 e faixa de 65536 IDs. Reserve essa faixa em um ambiente isolado. O mapeamento é fixo e não oferece isolamento entre locatários distintos.

```sh
ovc ct create lab
ovc ct start lab
ovc ct status lab
ovc ct shutdown lab
```

A criação registra uma definição para o rootfs preparado. O Engine recusa configurações divergentes do perfil restrito. O desligamento normal espera até 20 segundos. A operação explícita `ovc ct force-stop lab --yes` interrompe a carga imediatamente e pode causar perda de dados. Nenhuma destas operações está exposta pela API pública.
