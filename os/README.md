# Openvcp · perfil standalone

O objetivo é operar o plano de controle e o compute na mesma instalação Alpine x86_64. A montagem de laboratório combina o Manager e o agente Go, o Engine Rust, PostgreSQL 17, a console React servida por nginx, OpenRC e a [CLI ovc](https://github.com/OpenVCP/ovc). Sem dependência de um Manager remoto. Os nomes externos do produto são Openvcp e openvcp. Os componentes de terceiros preservam suas interfaces, licenças e identificação técnica.

## O que a CI monta

O workflow native.yml compila os programas e a console no Alpine 3.23. O job standalone reúne somente os arquivos de staging, excluindo o restante do checkout. O artefato de desenvolvimento openvcp-standalone-lab-x86_64 expira após três dias.

| Arquivo | Uso |
|---|---|
| openvcp-rootfs.tar.gz | Árvore de arquivos do perfil, sem PID 1 de teste, sem chaves pessoais e sem banco inicializado |
| vmlinuz-openvcp | Kernel da execução selecionada, de referência ou próprio |
| initramfs-openvcp-test | Sistema descartável de validação em RAM |
| SHA256SUMS | Verificação contra corrupção após o download |

O nome do arquivo de boot é independente da versão compilada. O workflow native.yml isolado testa o kernel LTS de referência extraído de APK verificado do Alpine. Em pushes do perfil de kernel, kernel.yml compila a imagem e os módulos antes de chamar native.yml com custom_kernel habilitado. Nessa execução o rootfs contém /etc/openvcp/kernel-release, /boot/config-openvcp e /lib/modules para a versão própria. O teste compara uname com a versão esperada e verifica o suporte KVM e os dois módulos de CPU sem carregá-los. O arquivo SHA256SUMS não constitui uma assinatura de release.

## Reproduzir o boot de laboratório

Em máquina de teste x86_64 com Docker, extraia o artefato em out/ na raiz do checkout e execute o comando abaixo. A instalação de pacotes ocorre dentro do contêiner de teste. O guest não recebe discos, placas de rede, acesso ao armazenamento do host ou /dev/kvm.

```sh
docker run --rm -v "$PWD/out:/out:ro" -v "$PWD/tests/alpine/boot.sh:/boot.sh:ro" alpine:3.23 \
  sh -ec 'apk add --no-cache qemu-system-x86_64 && sh /boot.sh'
```

O PID 1 de teste monta os sistemas de arquivos em memória, habilita loopback, confere a identidade, executa `ovc version` e `ovc metrics`, inicia PostgreSQL via socket com peer, aplica apenas as tabelas necessárias ao Manager e cria uma chave efêmera. Não inclui a migration de credenciais iniciais. O teste executa o Manager sem root, consulta `ovc health`, verifica o título da console e desliga. O marcador esperado é `Openvcp standalone boot passed`. Os dados são perdidos ao desligar.

O teste não inicia o agente como compute matriculado, não configura uma conta administrativa e não exercita o boot normal dos serviços OpenRC. A criação de usuários, emissão segura de certificados locais, persistência, bootloader e recuperação precisam de bootstrap próprio antes de uma instalação real. Não grave esses arquivos diretamente em discos de produção.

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

Use `git submodule update --init cli/openvcp-cli` com acesso a OpenVCP/ovc. Para atualizar, selecione a revisão publicada no submódulo limpo e execute `sh os/alpine/sync-ovc.sh`. Versione o ponteiro e os arquivos gerados juntos. A CI recompõe os fontes pelo histórico da separação e pelo patch gerado, verifica a revisão e os hashes SHA-256. O código da CLI é mantido em OpenVCP/ovc.

O boot de laboratório monta cgroups v2 e exige cpu, memory e pids. Dentro do ramdisk, o usuário openvcp-agent inicia um processo de emulação sem discos ou rede e consulta o monitor com `ovc machine status probe`. A CLI também consulta uma definição LXC parada. O marcador `Openvcp runtime checks passed` é obrigatório. Isso valida o empacotamento dos drivers, sem provar aceleração por hardware ou inicialização de um contêiner.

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

O script confere os hashes e acrescenta um arquivo CPIO a uma cópia temporária do initramfs. A primeira VM recebe 2048 MiB e uma vCPU. Somente nela o teste carrega o módulo do fabricante e concede o dispositivo ao usuário de teste openvcp-agent. Esse usuário inicia a segunda VM com 960 MiB da memória da primeira, usando o kernel e o initramfs originais. Ambos os níveis exigem KVM ativo pelo QMP e conclusão do boot pelo console serial. A CLI consulta o estado da segunda VM por um socket independente.

Após o desligamento da segunda VM, o teste cria em RAM um rootfs mínimo com BusyBox, configura um namespace de usuários e inicia a carga com lxc-start. Verifica execução do processo como UID 100000 no appliance, memória de 64 MiB, 32 processos e meia CPU. A CLI deve observar stopped, running e stopped. O encerramento via lxc-stop -k é forçado e restrito à carga temporária. Não há discos persistentes nem interfaces externas. Os comandos de criação e controle ainda precisam de integração ao Engine e ao Manager.
