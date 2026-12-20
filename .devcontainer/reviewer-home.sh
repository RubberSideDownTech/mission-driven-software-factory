#!/bin/sh
set -eu
umask 077
tool=${0##*/}
home=$HOME/.pi/agent/reviewer-homes/$tool
root=$HOME/.factory-traces
case "$tool" in
  claude) source=$home/.claude/projects; target=$root/claude/projects ;;
  agy) source=$home/.gemini/antigravity-cli/conversations; target=$root/agy/conversations ;;
  *) exit 1 ;;
esac
if ! mountpoint -q "$root" || [ "$(realpath -e "$source")" != "$target" ] || [ ! -w "$target" ]; then
  echo "Unavailable trace storage: $target. Run bash .devcontainer/setup-traces.sh from the factory checkout." >&2
  exit 1
fi
exec env -i HOME="$home" PATH="$PATH" TERM="${TERM:-xterm}" LANG=C.UTF-8 \
  DISABLE_AUTOUPDATER=1 "$(dirname "$0")/../lib/factory-review/$tool" "$@"
