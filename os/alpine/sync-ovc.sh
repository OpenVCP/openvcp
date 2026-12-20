#!/bin/sh
# Refresh the offline build inputs from a clean, pinned checkout.
set -eu
cd "$(dirname "$0")/../.."
cli=cli/openvcp-cli
test -z "$(git -C "$cli" status --porcelain)"
base=e9f8d6e0e9757ea5084d4febbad4b2c7f82466a4
git -C "$cli" rev-parse HEAD > os/alpine/ovc-revision
git -C "$cli" diff --no-renames -U0 --no-color --no-ext-diff "$base" HEAD -- go.mod go.sum cmd internal > os/alpine/ovc.patch
# The CLI contract test executes the Manager example from the pinned README.
git -C "$cli" diff --no-index -- /dev/null README.md >> os/alpine/ovc.patch || test "$?" = 1
(cd "$cli" && git ls-files -z -- README.md go.mod go.sum cmd internal | xargs -0 sha256sum) > os/alpine/ovc-bootstrap.sha256
