#!/bin/sh
# Offline from the host's perspective: no host installation or bootloader calls.
set -eu
case "${1:-}" in check|build) mode=$1 ;; *) echo "usage: $0 check|build NEW_OUTPUT_DIRECTORY" >&2; exit 2;; esac
test "$(uname -m)" = x86_64
here=$(cd "$(dirname "$0")" && pwd)
mkdir "${2:?new output directory required}"
out=$(cd "$2" && pwd)
tmp_root=${OPENVCP_KERNEL_TMPDIR:-${TMPDIR:-/tmp}}
mkdir -p "$tmp_root"
work=$(mktemp -d "$tmp_root/openvcp-kernel.XXXXXX")
trap 'rm -rf "$work"' EXIT
cd "$work"
# Kbuild and objtool invoke awk by name. Use the same implementation as aports.
mkdir tools
ln -s "$(command -v mawk)" tools/awk
export PATH="$work/tools:$PATH" AWK=mawk
if [ "$mode" = build ]; then
    for tool in openssl pahole bpftool depmod; do
        command -v "$tool" >/dev/null || { echo "missing build tool $tool" >&2; exit 1; }
    done
fi
fetch() {
    curl -fsSL --proto '=https' --retry 3 -o "$1" "$2"
}
pin=0c7d4e98ab3f58d95a8cf57c874473468a64f7af
fetch alpine.config "https://raw.githubusercontent.com/alpinelinux/aports/$pin/main/linux-lts/virt.x86_64.config"
for file in linux-6.18.tar.xz patch-6.18.68.xz; do
    fetch "$file" "https://cdn.kernel.org/pub/linux/kernel/v6.x/$file"
done
sha512sum -c "$here/sources.sha512"
tar -xf linux-6.18.tar.xz
xz -dc patch-6.18.68.xz > stable.patch
cd linux-6.18
patch -s -p1 < ../stable.patch
export ARCH=x86_64 KBUILD_BUILD_USER=openvcp KBUILD_BUILD_HOST=openvcp
export LOCALVERSION=""
scripts/kconfig/merge_config.sh -m ../alpine.config "$here/openvcp.config"
make -s olddefconfig
while IFS= read -r option; do
    grep -Fqx "$option" .config || { echo "unresolved option $option" >&2; exit 1; }
done < "$here/openvcp.config"
release=$(make -s kernelrelease)
test "$release" = 6.18.68-openvcp
cp .config "$out/config-openvcp"
printf '%s\n' "$release" > "$out/kernel-release"
if [ "$mode" = build ]; then
    make -s -j"${JOBS:-2}" bzImage modules
    make -s INSTALL_MOD_PATH="$out" INSTALL_MOD_STRIP=1 modules_install
    # Kbuild leaves a symlink to the temporary source tree.
    unlink "$out/lib/modules/$release/build" || test ! -L "$out/lib/modules/$release/build"
    cp arch/x86/boot/bzImage "$out/vmlinuz-openvcp"
    cp System.map "$out/System.map-openvcp"
fi
