#!/bin/sh
set -eu

branding_dir=${1:-/usr/share/openvcp/branding}
test -d "$branding_dir"

install -m 0644 "$branding_dir/os-release" /etc/os-release.openvcp
ln -sfn os-release.openvcp /etc/os-release
install -m 0644 "$branding_dir/issue" /etc/issue
install -m 0644 "$branding_dir/motd" /etc/motd
install -m 0644 "$branding_dir/profile" /etc/profile.d/openvcp.sh
cat "$branding_dir/hostname" > /etc/hostname
chmod 0644 /etc/hostname
install -d -m 0755 /etc/openvcp
install -m 0644 "$branding_dir/os-release" /etc/openvcp/os-release
printf '%s\n' 'OpenVCP OS branding installed' > /etc/openvcp/branding-status
