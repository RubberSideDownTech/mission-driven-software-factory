#!/usr/bin/env bash
set -euo pipefail
export GIT_NO_REPLACE_OBJECTS=1
if [[ $(git rev-parse --is-shallow-repository) != false ]]; then
  echo 'Publication needs complete history. Fetch the full history before sharing.' >&2
  exit 1
fi

scratch=$(mktemp -d)
trap 'rm -rf "$scratch"' EXIT
export GIT_INDEX_FILE="$scratch/index"
tip=$(git rev-parse --verify --end-of-options "$1^{commit}")
range=$tip
if [[ -n ${2:-} ]]; then
  base=$(git rev-parse --verify --end-of-options "$2^{commit}")
  range=$base..$tip
fi
git rev-list --reverse "$range" > "$scratch/commits"
while read -r commit; do
  git read-tree "$commit"
  node software/check-publication.mjs || {
    echo "Publication blocked at $commit. Remove private material from the outgoing history, not just the latest tree." >&2
    exit 1
  }
done < "$scratch/commits"
