# OpenVCP initramfs

O gerador cria um initramfs Alpine com `ovc`, `ovsh` e `ovsh-installer`. O conteúdo é montado em uma área temporária e empacotado como `newc` gzip.

```text
sh os/initramfs/build.sh rootfs bin/ovc bin/ovsh target/release/ovsh-installer out/initramfs-openvcp
```

O gerador não instala bootloader, não formata discos e não modifica o host. A TUI é iniciada somente quando a linha de comando do kernel solicitar `openvcp.mode=diagnostic`, `openvcp.mode=recovery` ou `openvcp.mode=lab`.

