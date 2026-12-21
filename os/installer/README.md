# OpenVCP standalone · instalação UEFI de desenvolvimento

## Gerar um disco por appliance

O instalador offline cria um **novo arquivo RAW** com GPT, uma partição EFI de 256 MiB e uma partição de dados ext4 de 2 GiB. Não aceita discos como destino. O tamanho lógico é 2306 MiB. Reserve também espaço temporário para a montagem. Esse perfil se destina à homologação em VM x86_64 isolada.

Use Linux, GNU coreutils, OpenSSL, grub-efi-amd64-bin, mtools, gdisk e e2fsprogs. Obtenha de uma execução confiável de native.yml com kernel próprio os arquivos vmlinuz-openvcp, initramfs-openvcp e SHA256SUMS. O kernel precisa incluir VirtIO Block, suporte GPT e ext4 embutidos. A soma confere integridade, sem provar autoria.

Como usuário sem privilégios, use um diretório privado **fora do checkout**. O destino precisa ser novo.

```sh
sh os/installer/image.sh out "$HOME/openvcp-instance"
(cd "$HOME/openvcp-instance" && sha256sum -c SHA256SUMS)
```

- Importe somente `openvcp.raw` como primeiro disco VirtIO Block de uma nova VM UEFI, com Secure Boot desativado para o laboratório. O perfil espera `/dev/vda2` com rótulo OPENVCPDATA. Use console serial ttyS0 a 115200. O ensaio usou 1 vCPU e 2048 MiB.
- Guarde `activation-code` separadamente em local restrito. Não envie esse arquivo ao Git, ao armazenamento de imagens ou ao log da CI. A imagem inicial contém apenas o resumo do código aleatório de 256 bits. Gere outra imagem para cada instalação. Uma cópia pré-ativação aceita o mesmo código.
- A verificação do checksum do RAW vale antes do primeiro boot. Proteja disco, console, firmware e backups. O volume contém chaves privadas e banco sem criptografia em repouso.

## Assistente e console

O instalador visual TUI oficial é o binário `/usr/bin/ovsh-installer`, compilado a partir do repositório OpenVCP/ovsh. A opção `Install OpenVCP OS to disk` executa a instalação persistente depois de listar os discos, exigir a confirmação literal `INSTALL OPENVCP OS` e validar a senha do usuário `openvcp`. O processo cria GPT, partição EFI, raiz ext4, fstab, rootfs, kernel, initramfs e entrada UEFI. O disco selecionado é apagado integralmente. O rootfs do instalador inclui `sgdisk`, `partprobe`, `mkfs.vfat`, `mkfs.ext4`, `mount`, `tar`, `grub-mkstandalone` e `chpasswd` como pré-requisitos do fluxo.

O primeiro boot prepara o banco com autenticação local peer, gera a chave JWT, duas autoridades certificadoras, os certificados de serviço e um UUID para o nó. O assistente oculta todas as entradas. Informe o código, um usuário de 3 a 32 caracteres iniciado por letra minúscula (demais caracteres a-z, 0-9, hífen ou sublinhado), uma senha com pelo menos 15 caracteres e no máximo 72 bytes e a confirmação.

A criação do usuário com bcrypt, a associação ADMIN e a auditoria bootstrap.admin são atômicas. A conta PostgreSQL do Manager continua somente leitura. Não há usuário administrativo predefinido. Após ativar, descarte o código conforme a política de segredos. Ele não recupera uma senha perdida.

No prompt `ovc>`, digite somente os argumentos. Substitua USUARIO pela conta criada.

```text
auth login USUARIO
ns list --output json
st disk list
st disk info vda --output json
net interface list
net interface info lo
audit list --output json
sys health
poweroff
```

As consultas de dispositivos leem o sysfs local. O disco vda contém o próprio appliance e precisa ser preservado. O nó pode levar alguns segundos até o primeiro heartbeat. Use `auth logout` ao sair. O comando local `poweroff` requer uma sessão administrativa válida. A console usa uma conta Linux dedicada, sem shell interativo para o operador. As operações de máquinas e contêineres não estão liberadas nesse menu. O Manager, nginx e o agente operam em loopback. A interface web não é publicada na rede externa.

## Persistência e recuperação

A raiz do sistema é recarregada em RAM. O volume mantém `/state/postgres`, `/state/config` (montado em `/etc/openvcp`) e `/state/runtime` (montado em `/var/lib/openvcp`). Arquivos em /run, sessões e alterações fora dessas áreas são voláteis. O assistente verifica o registro de auditoria caso a máquina tenha parado entre o commit e a confirmação local. Uma preparação incompleta anterior à marca prepared exige inspeção. O boot não formata volumes nem recria automaticamente o banco existente.

Os certificados de serviço valem 365 dias. A rotação automática, a recuperação de acesso, a atualização transacional, a instalação em disco físico, a expansão da partição e a administração remota segura ainda precisam de homologação ou implementação. Antes de modificar uma instalação, preserve o volume inteiro com os serviços parados e valide a restauração em ambiente isolado.

## Teste de dois boots

Use uma imagem nova e as ferramentas qemu-system-x86, qemu-utils e OVMF. O teste cria uma camada temporária de gravação e reutiliza essa mesma camada nos dois boots. O disco de entrada fica intacto. A VM não tem NIC. O padrão usa emulação de software. A opção OPENVCP_TEST_ACCEL=kvm exige laboratório autorizado.

```sh
python3 -B tests/alpine/installed_boot.py "$HOME/openvcp-instance" \
  /usr/share/OVMF/OVMF_CODE_4M.fd /usr/share/OVMF/OVMF_VARS_4M.fd
```

O teste verifica recusas do código incorreto, da confirmação divergente e do desligamento sem login. Exige autenticação nos dois boots, um único evento bootstrap.admin e o mesmo nó ONLINE. O workflow executa essa etapa com kernel próprio e descarta a imagem personalizada e o código.
