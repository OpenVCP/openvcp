#!/bin/sh
set -eu

test "$(uname -m)" = x86_64 || { echo "OpenVCP kernel check requires x86_64" >&2; exit 1; }
command -v podman >/dev/null || { echo "podman is required" >&2; exit 1; }

repo=$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)
out=${1:-$(mktemp -d /tmp/openvcp-kernel-check.XXXXXX)}
test ! -e "$out" || { echo "output directory must not already exist: $out" >&2; exit 1; }
parent=$(dirname -- "$out")
name=$(basename -- "$out")
mkdir -p "$parent"

podman run --rm --net host \
  -v "$repo:/src:ro" \
  -v "$parent:/work:rw" \
  alpine:3.23 sh -ec '
    apk add --no-cache \
      git curl build-base bash bc bison flex perl linux-headers \
      openssl openssl-dev mawk bpftool elfutils-dev gmp-dev \
      mpc1-dev mpfr-dev zstd pahole python3 diffutils findutils \
      xz tar patch coreutils sed kmod
    sh /src/os/kernel/build.sh check "/work/$1"
  ' sh "$name"

echo "OpenVCP kernel configuration verified in Alpine 3.23: $out"

