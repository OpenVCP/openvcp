#!/bin/sh
# Reproduce the pinned CLI without cross-repository credentials in CI.
set -eu
cd "$(dirname "$0")/../.."
test "$(git rev-parse HEAD:cli/openvcp-cli)" = "$(cat os/alpine/ovc-revision)"
cli=cli/openvcp-cli
mkdir -p "$cli"
test -z "$(ls -A "$cli")"
git archive 6e5886e78dfc209d0257b1d1e0bb35c851c1d47b:cli/openvcp-cli cmd go.mod go.sum | tar -x -C "$cli"
(cd "$cli" && go mod edit -module github.com/OpenVCP/ovc)
if test -s os/alpine/ovc.patch; then
    git apply --unidiff-zero --directory="$cli" os/alpine/ovc.patch
fi
(cd "$cli" && sha256sum -c ../../os/alpine/ovc-bootstrap.sha256)
