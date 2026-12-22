# Build context is assembled by the CI job and contains no host configuration.
FROM alpine:3.23 AS appliance
RUN apk add --no-cache alpine-base openrc ca-certificates iproute2 nftables \
      qemu-system-x86_64 qemu-img lxc nginx postgresql17 postgresql17-client \
      openssl kmod e2fsprogs gptfdisk dosfstools util-linux grub-efi cmd:lsblk \
      xorg-server xinit openbox libx11 libxkbcommon libxkbcommon-x11 \
      libxcursor libxi libxrandr libxinerama libxfixes libxrender \
      libxcomposite libxdamage libxext xcb-util xcb-util-image \
      xcb-util-keysyms xcb-util-renderutil && \
    addgroup -S openvcp && adduser -S -G openvcp -H openvcp && \
    adduser -S -D -h /home/openvcp -s /bin/ash openvcp-login && \
    addgroup -S openvcp-agent && adduser -S -G openvcp-agent -H openvcp-agent && \
    install -d -m 0700 -o openvcp-agent -g openvcp-agent /var/lib/openvcp/machines && \
    install -d -m 0700 -o openvcp-agent -g openvcp-agent /var/lib/openvcp/agent && \
    install -d -m 0755 /etc/openvcp /var/lib/openvcp/lxc /usr/libexec/openvcp
COPY bin/ovc bin/ovsh bin/ovsh-installer bin/ovsh-installer-gui /usr/bin/
COPY bin/openvcp-manager bin/openvcp-agent-native /usr/sbin/
COPY bin/openvcp-engine /usr/libexec/openvcp/
COPY --chmod=0755 bin/openvcp-bootstrap /usr/libexec/openvcp/openvcp-bootstrap
COPY console/ /usr/share/openvcp/console/
COPY schema.sql /usr/share/openvcp/schema.sql
COPY branding/ /usr/share/openvcp/branding/
COPY live/ /usr/share/openvcp/live/
COPY openrc/ /tmp/services/
COPY nginx.conf /etc/nginx/nginx.conf
COPY os-release /usr/lib/os-release
COPY apply-network /usr/libexec/openvcp/apply-network
RUN set -eu; \
    chmod 0755 /usr/bin/ovc /usr/bin/ovsh /usr/bin/ovsh-installer /usr/bin/ovsh-installer-gui /usr/sbin/openvcp-* /usr/libexec/openvcp/openvcp-engine /usr/libexec/openvcp/apply-network; \
    chmod 0755 /usr/share/openvcp/live/live-init /usr/share/openvcp/live/xinitrc; \
    sed -i 's#^\(openvcp-login:[^:]*:[^:]*:[^:]*:[^:]*:/home/openvcp:\).*$#\1/usr/bin/ovsh#' /etc/passwd; \
    for name in openvcp-manager openvcp-agent-native; do \
      install -m755 /tmp/services/$name.initd /etc/init.d/$name; \
      install -m640 /tmp/services/$name.confd /etc/conf.d/$name; \
    done; \
    install -m755 /tmp/services/openvcp-driver.initd /etc/init.d/openvcp-driver; \
    rm -r /tmp/services; \
    sh /usr/share/openvcp/branding/apply.sh /usr/share/openvcp/branding; \
    mkdir -p /run/nginx; nginx -t; ovc version; test -s /usr/share/openvcp/console/index.html; \
    test -f /etc/alpine-release; test -x /usr/bin/qemu-system-x86_64; test -x /usr/bin/ovsh; \
    grep -q '^openvcp-login:' /etc/passwd

FROM alpine:3.23 AS pack
RUN apk add --no-cache cpio gzip tar squashfs-tools && mkdir /out
COPY --from=appliance / /rootfs/
COPY kernel/ /kernel/
WORKDIR /rootfs
RUN set -eu; \
    mkdir -p boot; if test -f /kernel/reference; then \
      cd /tmp; apk fetch --no-cache linux-lts; apk verify linux-lts-*.apk; \
      tar --ignore-zeros -xOf linux-lts-*.apk boot/vmlinuz-lts > /out/vmlinuz-openvcp; \
      tar --ignore-zeros -xf linux-lts-*.apk -C /rootfs lib/modules; \
    else \
      cp /kernel/vmlinuz-openvcp /out/; \
      cp /kernel/kernel-release etc/openvcp/kernel-release; \
      cp -a /kernel/lib/modules lib/; \
      cp /kernel/config-openvcp boot/; \
    fi; \
    test -s /out/vmlinuz-openvcp
RUN tar -czf /out/openvcp-rootfs.tar.gz .
RUN mksquashfs /rootfs /out/openvcp-installer.squashfs -noappend -comp zstd -all-root
COPY --chmod=0755 init-standalone /rootfs/init
RUN find . -print0 | cpio --null -o -H newc > /tmp/installed.cpio && gzip -1c /tmp/installed.cpio > /out/initramfs-openvcp && rm -f /tmp/installed.cpio
# Only the disposable boot test receives the diagnostic PID 1.
COPY --chmod=0755 bin/session-probe /rootfs/session-probe
COPY init-test /rootfs/init
RUN chmod 0755 init && find . -print0 | cpio --null -o -H newc > /tmp/boot.cpio && \
    gzip -1c /tmp/boot.cpio > /out/initramfs-openvcp-test && rm -f /tmp/boot.cpio
COPY --chmod=0755 installer-init /installer-init
COPY --chmod=0755 init-standalone /installer-init-standalone
RUN mkdir -p /rootfs/installer-assets && \
    cp /out/vmlinuz-openvcp /rootfs/installer-assets/ && \
    cp /out/initramfs-openvcp /rootfs/installer-assets/ && \
    cp /out/openvcp-rootfs.tar.gz /rootfs/installer-assets/ && \
    cp /installer-init-standalone /rootfs/installer-assets/init-standalone && \
    cp /installer-init /rootfs/init && find . -print0 | cpio --null -o -H newc > /tmp/installer.cpio && \
    gzip -1c /tmp/installer.cpio > /out/initramfs-openvcp-installer && rm -f /tmp/installer.cpio && \
    cd /out && sha256sum vmlinuz-openvcp initramfs-openvcp initramfs-openvcp-test initramfs-openvcp-installer openvcp-rootfs.tar.gz openvcp-installer.squashfs > SHA256SUMS

FROM scratch
COPY --from=pack /out/ /
