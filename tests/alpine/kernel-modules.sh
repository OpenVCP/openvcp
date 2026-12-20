#!/bin/sh
# Offline only. Resolve against the staged tree, never load host modules.
set -eu
root=$(cd "${1:?kernel artifact directory required}" && pwd)
release=$(cat "$root/kernel-release")
echo "$release" | grep -Ex '[0-9]+\.[0-9]+\.[0-9]+-openvcp'
tmp=$(mktemp -d)
trap 'rm -f "$tmp/module.ko"; rmdir "$tmp"' EXIT
for module in kvm_intel kvm_amd vhost_net vhost_vsock tun veth bridge 8021q nf_tables; do
    path=$(modinfo -b "$root" -k "$release" -n "$module")
    case "$path" in
        "$root/lib/modules/$release/kernel/"*.ko.gz)
            # Some host kmod builds lack zlib support.
            gzip -dc "$path" > "$tmp/module.ko"
            path=$tmp/module.ko ;;
        "$root/lib/modules/$release/kernel/"*.ko) ;;
        *) echo "Unexpected module path: $path" >&2; exit 1 ;;
    esac
    name=$(modinfo -F name "$path")
    magic=$(modinfo -F vermagic "$path")
    if [ "$name" != "$module" ] || [ "${magic%% *}" != "$release" ]; then
        echo "Module mismatch: $module ($name, $magic)" >&2
        exit 1
    fi
    echo "$name: $release"
done
