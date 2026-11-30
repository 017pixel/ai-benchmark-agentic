#!/bin/sh
# Legt den Projektbefehl als Symlink in ~/.local/bin ab. Kein sudo nötig.
set -eu

ROOT="$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)"
BIN_DIR="${HOME}/.local/bin"
mkdir -p "$BIN_DIR"
chmod +x "$ROOT/bin/bench.mjs"
ln -sfn "$ROOT/bin/bench.mjs" "$BIN_DIR/bench"
printf 'bench -> %s\n' "$BIN_DIR/bench"
