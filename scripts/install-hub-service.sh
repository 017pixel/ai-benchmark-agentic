#!/bin/sh
# Installiert oder aktualisiert den Hub als User-Dienst. Kein sudo nötig.
set -eu

ROOT="$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)"
UNIT_DIR="${XDG_CONFIG_HOME:-$HOME/.config}/systemd/user"
export XDG_RUNTIME_DIR="${XDG_RUNTIME_DIR:-/run/user/$(id -u)}"
export DBUS_SESSION_BUS_ADDRESS="${DBUS_SESSION_BUS_ADDRESS:-unix:path=$XDG_RUNTIME_DIR/bus}"

mkdir -p "$ROOT/.data" "$UNIT_DIR"
chmod 700 "$ROOT/.data"
cp "$ROOT/deploy/ai-benchmark-hub.service" "$UNIT_DIR/ai-benchmark-hub.service"

systemctl --user daemon-reload
systemctl --user enable ai-benchmark-hub.service >/dev/null
if systemctl --user is-active --quiet ai-benchmark-hub.service; then
  systemctl --user restart ai-benchmark-hub.service
else
  systemctl --user start ai-benchmark-hub.service
fi

sleep 1
systemctl --user --no-pager --lines=8 status ai-benchmark-hub.service || true
