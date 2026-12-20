#!/usr/bin/env bash
set -euo pipefail
umask 077
pin=9cd9ca3a51c3d3e2a99d2488a25baf73a2204451
repo=${SCB_CATALOG_REPO:-}
if [[ -z "$repo" ]]; then
  repo=$(mktemp -d)
  trap 'rm -rf -- "$repo"' EXIT
  git init --bare --quiet "$repo"
  git -C "$repo" fetch --quiet --depth=1 https://github.com/gabeorlanski/scb-problems.git "$pin"
fi
gitcat() { git -C "$repo" "$@"; }
{
  gitcat rev-parse "$pin^{commit}" "$pin^{tree}"
  for problem in eve_jump_planner file_backup forge; do
    gitcat rev-parse "$pin:$problem"
    gitcat ls-tree "$pin:$problem" | awk '$4 ~ /^(config\.yaml|checkpoint_[0-9]+\.md)$/ {print $3}'
  done
} | sort -u | gitcat pack-objects --stdout
