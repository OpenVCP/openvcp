#!/bin/sh
# Refresh the offline build inputs from a clean, pinned checkout.
set -eu
cd "$(dirname "$0")/../.."
cli=cli/openvcp-cli
test -z "$(git -C "$cli" status --porcelain)"
base=e9f8d6e0e9757ea5084d4febbad4b2c7f82466a4
git -C "$cli" rev-parse HEAD > os/alpine/ovc-revision
git -C "$cli" diff -U0 --no-color --no-ext-diff "$base" HEAD -- go.mod go.sum cmd > os/alpine/ovc.patch
(cd "$cli" && sha256sum go.mod go.sum cmd/ovc/*.go) > os/alpine/ovc-bootstrap.sha256
