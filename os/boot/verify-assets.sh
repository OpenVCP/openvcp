#!/bin/sh
set -eu
base=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
"$base/assets/verify-logo.sh"
test -f "$base/grub/themes/openvcp/theme.txt" || { echo 'OpenVCP GRUB theme missing' >&2; exit 1; }
for asset in background.png selection.png fonts/openvcp-console.pf2; do
    test -s "$base/grub/themes/openvcp/$asset" || {
        echo "OpenVCP GRUB asset missing: $asset" >&2
        exit 1
    }
done
echo 'OpenVCP boot assets verified'
