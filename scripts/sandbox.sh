#!/bin/sh
# Startet einen Befehl in einer eigenen User-, Mount-, PID-, Netzwerk- und UTS-Namespace.
# Der Prozess sieht nur /usr (read-only), ein frisches /proc, /dev, /tmp und den
# übergebenen Arbeitsordner. Kein Host-Home, kein /projects, kein Netzwerk.
#
# Aufruf: scripts/sandbox.sh <arbeitsordner> <befehl> [argumente...]
# Rückgabe: Exitcode des Befehls, 90 wenn Voraussetzungen fehlen.

set -eu

if [ "$#" -lt 2 ]; then
  echo "Aufruf: sandbox.sh <arbeitsordner> <befehl> [argumente...]" >&2
  exit 64
fi

WORK="$1"
shift
if [ ! -d "$WORK" ]; then
  echo "Arbeitsordner fehlt: $WORK" >&2
  exit 65
fi
if ! command -v unshare >/dev/null 2>&1; then
  echo "unshare fehlt. User-Namespaces sind nicht verfügbar." >&2
  exit 90
fi

BASE="$(mktemp -d "${TMPDIR:-/tmp}/bench-sandbox.XXXXXX")"
ROOT="$BASE/root"
mkdir -p "$ROOT"

cleanup() {
  chmod -R u+rwx "$BASE" 2>/dev/null || true
  rm -rf "$BASE" 2>/dev/null || true
}
trap cleanup EXIT INT TERM

set +e
unshare --user --map-root-user --mount --pid --net --uts --fork --kill-child \
  sh -c '
    set -eu
    ROOT="$1"
    WORK="$2"
    TMPFS_MB="$3"
    shift 3

    mkdir -p "$ROOT/usr" "$ROOT/proc" "$ROOT/dev" "$ROOT/dev/pts" "$ROOT/dev/shm" \
      "$ROOT/tmp" "$ROOT/work" "$ROOT/etc" "$ROOT/run"
    mount --bind /usr "$ROOT/usr"
    mount -o remount,bind,ro "$ROOT/usr"
    ln -sfn usr/bin "$ROOT/bin"
    ln -sfn usr/sbin "$ROOT/sbin"
    ln -sfn usr/lib "$ROOT/lib"
    ln -sfn usr/lib64 "$ROOT/lib64"

    cp /etc/ld.so.cache "$ROOT/etc/" 2>/dev/null || true
    cp /etc/nsswitch.conf "$ROOT/etc/" 2>/dev/null || true
    cp /etc/localtime "$ROOT/etc/" 2>/dev/null || true
    mkdir -p "$ROOT/etc/ssl"
    cp -a /etc/ssl/certs "$ROOT/etc/ssl/" 2>/dev/null || true
    cp /etc/ssl/openssl.cnf "$ROOT/etc/ssl/" 2>/dev/null || true
    printf "root:x:0:0:sandbox:/work:/bin/sh\nsandbox:x:1000:1000:sandbox:/work:/bin/sh\n" > "$ROOT/etc/passwd"
    printf "root:x:0:\nsandbox:x:1000:\n" > "$ROOT/etc/group"
    printf "127.0.0.1 localhost\n::1 localhost\n" > "$ROOT/etc/hosts"
    : > "$ROOT/etc/resolv.conf"

    mount -t proc proc "$ROOT/proc"
    mount -t tmpfs -o "size=${TMPFS_MB}m" tmpfs "$ROOT/tmp"
    mount -t tmpfs -o "size=64m" tmpfs "$ROOT/dev/shm"
    mount --bind "$WORK" "$ROOT/work"

    : > "$ROOT/dev/null"; : > "$ROOT/dev/zero"; : > "$ROOT/dev/random"; : > "$ROOT/dev/urandom"; : > "$ROOT/dev/tty"
    mount --bind /dev/null "$ROOT/dev/null"
    mount --bind /dev/zero "$ROOT/dev/zero"
    mount --bind /dev/random "$ROOT/dev/random"
    mount --bind /dev/urandom "$ROOT/dev/urandom"
    mount --bind /dev/tty "$ROOT/dev/tty" 2>/dev/null || true
    mount -t devpts devpts "$ROOT/dev/pts" 2>/dev/null || true

    hostname bench-sandbox 2>/dev/null || true
    printf "sandbox\n" > "$ROOT/etc/hostname"

    ulimit -f 524288 2>/dev/null || true
    ulimit -u 512 2>/dev/null || true
    ulimit -n 1024 2>/dev/null || true

    if [ -x /usr/bin/setpriv ]; then
      exec chroot "$ROOT" /usr/bin/setpriv \
        --bounding-set=-all --inh-caps=-all --ambient-caps=-all --no-new-privs \
        /usr/bin/env -i \
        PATH=/usr/local/bin:/usr/bin:/bin \
        HOME=/work \
        TMPDIR=/tmp \
        XDG_CACHE_HOME=/tmp/.cache \
        npm_config_cache=/tmp/npm-cache \
        LANG=C.UTF-8 \
        LC_ALL=C.UTF-8 \
        TERM=xterm-256color \
        BENCH_SANDBOX=1 \
        "$@"
    fi

    exec chroot "$ROOT" /usr/bin/env -i \
      PATH=/usr/local/bin:/usr/bin:/bin \
      HOME=/work \
      TMPDIR=/tmp \
      XDG_CACHE_HOME=/tmp/.cache \
      npm_config_cache=/tmp/npm-cache \
      LANG=C.UTF-8 \
      LC_ALL=C.UTF-8 \
      TERM=xterm-256color \
      BENCH_SANDBOX=1 \
      "$@"
  ' sh "$ROOT" "$WORK" "${BENCH_SANDBOX_TMPFS_MB:-512}" "$@"
status=$?
set -e
exit "$status"
