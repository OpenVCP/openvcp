#!/bin/sh
set -eu

test "$(uname -m)" = x86_64 || { echo "OpenVCP kernel check requires x86_64" >&2; exit 1; }
command -v podman >/dev/null || { echo "podman is required" >&2; exit 1; }

mode=${OPENVCP_KERNEL_MODE:-check}
case "$mode" in check|build) ;; *) echo "OPENVCP_KERNEL_MODE must be check or build" >&2; exit 2 ;; esac

repo=$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)
out=${1:-$(mktemp -d /tmp/openvcp-kernel-check.XXXXXX)}
test ! -e "$out" || { echo "output directory must not already exist: $out" >&2; exit 1; }
parent=$(dirname -- "$out")
name=$(basename -- "$out")
mkdir -p "$parent"
podman run --rm --net host \
  -e OPENVCP_KERNEL_MODE="$mode" \
  -e JOBS="${JOBS:-2}" \
  -v "$repo:/src:ro" \
  -v "$parent:/work:rw" \
  alpine:3.23 sh -ec '
    mkdir -p /work/tmp/$$
    export TMPDIR=/work/tmp/$$
    apk add --no-cache \
      git curl build-base bash bc bison flex perl linux-headers \
      openssl openssl-dev mawk bpftool elfutils-dev gmp-dev \
      mpc1-dev mpfr-dev zstd pahole python3 diffutils findutils \
      xz tar patch coreutils sed kmod
    sh /src/os/kernel/build.sh "$OPENVCP_KERNEL_MODE" "/work/$1"
  ' sh "$name"

echo "OpenVCP kernel $mode completed in Alpine 3.23: $out"

