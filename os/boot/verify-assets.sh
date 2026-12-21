#!/bin/sh
set -eu
base=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
"$base/assets/verify-logo.sh"
test -f "$base/grub/themes/openvcp/theme.txt" || { echo 'OpenVCP GRUB theme missing' >&2; exit 1; }
echo 'OpenVCP boot assets verified'
