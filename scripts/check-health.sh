#!/usr/bin/env bash
# Starts web (dev storage, no Docker) + worker, waits for GET /healthz = 200, then stops them.
# Usage: scripts/check-health.sh [port]
set -uo pipefail
cd "$(dirname "$0")/.."
PORT="${1:-3177}"
export BB_STORAGE=dev BB_DATA_DIR="${BB_DATA_DIR:-$PWD/.data/health}" PORT PG_SOCKET_PORT=$((PORT+2000)) LLM_PROVIDER="${LLM_PROVIDER:-fixture}"
mkdir -p .data logs
cleanup() { for p in "${WEB:-}" "${WRK:-}"; do [[ -n "$p" ]] && kill -- -"$p" 2>/dev/null; done; wait 2>/dev/null; }
trap cleanup EXIT
rm -rf "$BB_DATA_DIR"
setsid pnpm -F web dev >logs/health-web.log 2>&1 &
WEB=$!
for i in $(seq 1 90); do
  code=$(curl -s -o /tmp/healthz.json -w "%{http_code}" "http://127.0.0.1:$PORT/healthz" 2>/dev/null)
  [[ "$code" == "200" ]] && break
  sleep 1
done
if [[ "$code" != "200" ]]; then echo "healthz returned ${code:-nothing}"; tail -20 logs/health-web.log; exit 1; fi
cat /tmp/healthz.json; echo
# worker must connect to the shared dev database and claim a ping job
PG_SOCKET_URL="postgres://postgres@127.0.0.1:$PG_SOCKET_PORT/postgres" setsid pnpm -F worker dev >logs/health-worker.log 2>&1 &
WRK=$!
for i in $(seq 1 30); do grep -q "\[worker\] ready" logs/health-worker.log && break; sleep 1; done
if ! grep -q "\[worker\] ready" logs/health-worker.log; then echo "worker did not start"; tail -20 logs/health-worker.log; exit 1; fi
echo "web + worker up on dev storage"
