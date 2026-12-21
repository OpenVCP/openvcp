#!/bin/sh
set -eu
base=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
logo="$base/logo_openvcp.png"
sig="$base/logo_openvcp.sig.b64"
pub="$base/logo_openvcp.pub.pem"
digest="$base/logo_openvcp.sha256.b64"
test -s "$logo" && test -s "$sig" && test -s "$pub" && test -s "$digest" || { echo 'OpenVCP logo assets are incomplete' >&2; exit 1; }
test "$(openssl dgst -sha256 -binary "$logo" | base64 -w0)" = "$(tr -d '\n' < "$digest")" || { echo 'OpenVCP logo digest mismatch' >&2; exit 1; }
base64 -d "$sig" > "$base/.logo.sig.tmp"
trap 'rm -f "$base/.logo.sig.tmp"' EXIT
openssl pkeyutl -verify -pubin -inkey "$pub" -rawin -in "$logo" -sigfile "$base/.logo.sig.tmp" >/dev/null
echo 'OpenVCP official logo verified'
