# OpenVCP initramfs

O initramfs contém somente o ambiente de early boot. Ele prepara proc, sysfs,
devtmpfs e os módulos de storage, monta a mídia de instalação, monta
`openvcp-installer.squashfs` e executa `switch_root` para o ambiente Live.

```text
O instalador gráfico, Xorg, Xinit, Openbox e o motor de instalação pertencem ao
filesystem Live e não são iniciados pelo PID 1 do initramfs.
```

O gerador não instala bootloader, não formata discos e não modifica o host. A TUI é iniciada somente quando a linha de comando do kernel solicitar `openvcp.mode=diagnostic`, `openvcp.mode=recovery` ou `openvcp.mode=lab`.

