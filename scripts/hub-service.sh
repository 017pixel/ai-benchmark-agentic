#!/bin/sh
# Wartet auf die Tailscale-Adresse und startet den Hub nur dort.
set -eu

ROOT="$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)"
PORT="${BENCH_HUB_PORT:-4310}"
IP=""

for _ in $(seq 1 30); do
  IP="$(tailscale ip -4 2>/dev/null | head -n 1 || true)"
  [ -n "$IP" ] && break
  sleep 2
done

if [ -z "$IP" ]; then
  echo "Keine Tailscale-IPv4 verfügbar. Hub wird nicht gestartet." >&2
  exit 1
fi

exec node "$ROOT/bin/bench.mjs" hub --host "$IP" --port "$PORT"
