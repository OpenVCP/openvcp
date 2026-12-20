#!/bin/sh
# Run as the unprivileged openvcp user inside a disposable Alpine CI job.
set -eu
test "$(id -un)" = openvcp
test -S "${OPENVCP_TEST_SOCKET:?}/.s.PGSQL.5432"
umask 077
work=$(mktemp -d)
cleanup() {
    if [ -n "${pid:-}" ]; then kill "$pid" 2>/dev/null || true; fi
    rm -f "$work/key" "$work/cli-error"
    rmdir "$work"
}
trap cleanup EXIT
export OPENVCP_DATABASE_URL="host=$OPENVCP_TEST_SOCKET dbname=postgres user=openvcp"
export OPENVCP_JWT_SECRET_FILE="$work/key"
head -c 48 /dev/urandom | base64 > "$work/key"
/tmp/openvcp-manager &
pid=$!
base=http://127.0.0.1:8082
curl -fsS --retry 5 --retry-connrefused --retry-delay 1 "$base/health/live" | grep -Fx ok
curl -fsS "$base/health/ready" | grep -Fx ready
# Only the appliance boot test may use the internal CLI operationally.
if /tmp/ovc health 2>"$work/cli-error"; then exit 1; fi
grep -F "dentro do appliance OpenVCP" "$work/cli-error"
rm -f "$work/cli-error"
test "$(curl -s -o /dev/null -w '%{http_code}' "$base/api/v1/hosts")" = 401
test "$(curl -s -o /dev/null -w '%{http_code}' -H 'Content-Type: application/json' -d '{"username":"absent","password":"invalid"}' "$base/api/v1/auth/login")" = 401
kill -TERM "$pid"
wait "$pid"
pid=
