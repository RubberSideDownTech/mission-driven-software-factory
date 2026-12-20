#!/usr/bin/env bash
set -euo pipefail
umask 077
root=$HOME/.factory-traces
homes=$HOME/.pi/agent/reviewer-homes

fail() {
  echo "Factory traces: $*" >&2
  exit 1
}

mountpoint -q "$root" || fail "missing host mount: $root"
[[ ! -L $root ]] || fail "unexpected link: $root"
for name in pi claude agy ask; do
  dir=$root/$name
  [[ ! -L $dir ]] || fail "unexpected link: $dir"
  mkdir -p "$dir"
  probe=$(mktemp "$dir/.write-test.XXXXXXXX")
  rm "$probe"
done

check_pi() (
  clean=$(mktemp -d)
  trap 'rm -rf "$clean"' EXIT
  cd "$clean"
  printf '%s\n' '{"type":"get_state"}' |
    env -i HOME="$clean" PATH="$PATH" PI_CODING_AGENT_SESSION_DIR="${PI_CODING_AGENT_SESSION_DIR:-}" \
      timeout 15 pi --offline --mode rpc -ne -ns 2>"$clean/diagnostic" |
    jq -e --arg dir "$root/pi" 'select(.command=="get_state") | .data.sessionFile | split("/")[:-1] | join("/") == $dir' >/dev/null
)

check_pi || fail "fresh Pi session does not select $root/pi; check PI_CODING_AGENT_SESSION_DIR"

link_trace() {
  local source=$1 target=$2 kind=$3
  [[ ! -L $target ]] || fail "unexpected link: $target"
  if [[ -L $source ]]; then
    [[ $(readlink "$source") == "$target" && -e $target ]] || fail "check link: $source"
    return
  fi
  if pgrep -u "$UID" -x 'claude|agy|antigravity' >/dev/null; then
    fail "close Claude and Antigravity before migrating $source"
  fi
  if [[ -e $source ]]; then
    [[ ! -e $source.migrating && ! -L $source.migrating ]] || fail "check interrupted migration: $source"
    [[ ! -e $target ]] || fail "both locations contain data: $source and $target"
    cp -a -- "$source" "$target"
    diff -qr --no-dereference "$source" "$target" || fail "copy verification failed: $source"
    mv -T -- "$source" "$source.migrating"
    ln -sT "$target" "$source"
    rm -r -- "$source.migrating"
    return
  fi
  if [[ $kind == directory ]]; then
    mkdir -p "$target"
  elif [[ ! -e $target ]]; then
    touch "$target"
  fi
  ln -sT "$target" "$source"
}

claude=$homes/claude/.claude
agy=$homes/agy/.gemini/antigravity-cli
mkdir -p "$claude" "$agy"
if [[ ! -L $agy/conversation_summaries.db ]]; then
  for suffix in wal shm journal; do
    [[ ! -e $agy/conversation_summaries.db-$suffix ]] || fail "close Antigravity cleanly before moving its database"
  done
fi
link_trace "$claude/projects" "$root/claude/projects" directory
link_trace "$claude/history.jsonl" "$root/claude/history.jsonl" file
for name in conversations brain annotations implicit media_cas log; do
  link_trace "$agy/$name" "$root/agy/$name" directory
done
for name in history.jsonl conversation_summaries.db; do
  link_trace "$agy/$name" "$root/agy/$name" file
done
