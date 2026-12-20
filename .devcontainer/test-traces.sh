#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
sandbox=$(mktemp -d)
trap 'rm -rf "$sandbox"' EXIT
export HOME=$sandbox PATH="$sandbox/bin:$PATH"
root=$HOME/.factory-traces
export PI_CODING_AGENT_SESSION_DIR=$root/pi
homes=$HOME/.pi/agent/reviewer-homes
claude=$homes/claude/.claude
agy=$homes/agy/.gemini/antigravity-cli
setup=.devcontainer/setup-traces.sh
mkdir -p "$root" "$HOME/bin" "$claude/projects" "$agy/conversations"
printf 'prior\n' > "$claude/projects/session.jsonl"
printf 'prior\n' > "$agy/conversations/session.pb"
touch "$claude/.credentials.json" "$agy/antigravity-oauth-token-unified"

if bash "$setup"; then exit 1; fi
ln -s /bin/true "$HOME/bin/mountpoint"
ln -s /bin/false "$HOME/bin/pgrep"
if PI_CODING_AGENT_SESSION_DIR=$HOME/wrong bash "$setup"; then exit 1; fi
mkdir "$root/claude/projects"
if bash "$setup"; then exit 1; fi
rmdir "$root/claude/projects"
bash "$setup"
printf 'after\n' >> "$claude/projects/session.jsonl"
printf 'after\n' >> "$agy/conversations/session.pb"
bash "$setup"
for f in "$root/claude/projects/session.jsonl" "$root/agy/conversations/session.pb"; do
  diff <(printf 'prior\nafter\n') "$f"
done
[[ -f $claude/.credentials.json && -f $agy/antigravity-oauth-token-unified ]]
[[ -z $(find "$root" \( -name '*credentials*' -o -name '*oauth*' \)) ]]

mkdir -p "$HOME/lib/factory-review"
for client in claude agy; do
  install -m755 .devcontainer/reviewer-home.sh "$HOME/bin/$client"
  printf '%s\n' '#!/bin/bash' 'case "$1" in' 'auth) echo "{\"loggedIn\":true,\"authMethod\":\"claude.ai\"}" ;;' 'login) exit 0 ;;' '*) echo "${!#}" ;;' 'esac' > "$HOME/lib/factory-review/$client"
  chmod +x "$HOME/lib/factory-review/$client"
done
ask=.pi/skills/ask/ask.sh
bash "$ask" both <<< 'synthetic evidence' >/dev/null
for client in claude agy; do
  cmp "$root"/ask/*/request.txt "$root"/ask/*/"$client.txt"
  grep -qx 'response received' "$root"/ask/*/"$client.status"
done
ln -sf /bin/false "$HOME/lib/factory-review/agy"
if bash "$ask" agy <<< 'failure' >/dev/null; then exit 1; fi
grep -qx incomplete "$root"/ask/*/agy.status
[[ -z $(find "$root/ask" -mindepth 1 -perm /077) ]]
echo 'Trace setup and synthetic review checks passed.'
