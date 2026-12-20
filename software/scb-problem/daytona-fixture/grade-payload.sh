set -euo pipefail
umask 077

archive=$1
archive_sha256=$2
evaluator_revision=$3
catalog_revision=$4
problem=$5
checkpoint=$6

mkdir results
results=$(realpath -e results)
scratch=$(mktemp -d "${TMPDIR%/}/scb-fixture.XXXXXXXX")
trap 'rm -rf -- "$scratch"' EXIT
export HOME="$scratch/home" TMPDIR="$scratch/tmp" PYTHONDONTWRITEBYTECODE=1
export XDG_CONFIG_HOME="$HOME/config" XDG_CACHE_HOME="$HOME/cache"
export GIT_CONFIG_NOSYSTEM=1 GIT_CONFIG_GLOBAL=/dev/null GIT_NO_REPLACE_OBJECTS=1
export GIT_OPTIONAL_LOCKS=0 GIT_NO_LAZY_FETCH=1 GIT_ALLOW_PROTOCOL=''
mkdir "$HOME" "$TMPDIR" "$scratch/submission"

SCB_ROOT=$(realpath -e -- "$SCB_ROOT")
SCBENCH_PROBLEMS_PATH=$(realpath -e -- "$SCBENCH_PROBLEMS_PATH")
UV_CACHE_DIR=$(realpath -e -- "$UV_CACHE_DIR")
export SCB_ROOT SCBENCH_PROBLEMS_PATH UV_CACHE_DIR

require_checkout() {
    local directory=$1 expected=$2
    local -a git_command=(git -c "safe.directory=$directory" -C "$directory")
    if [[ $("${git_command[@]}" rev-parse --show-toplevel) != "$directory" ||
          $("${git_command[@]}" rev-parse HEAD) != "$expected" ]] ||
       ! "${git_command[@]}" diff --quiet HEAD --; then
        printf 'Expected a clean pinned checkout at %s (%s)\n' "$directory" "$expected" >&2
        exit 1
    fi
}

require_checkout "$SCB_ROOT" "$evaluator_revision"
require_checkout "$SCBENCH_PROBLEMS_PATH" "$catalog_revision"
test -x "$SCB_ROOT/.venv/bin/slop-code"
test -r "$SCB_ROOT/configs/environments/local-py.yaml"
test -d "$UV_CACHE_DIR" && test -w "$UV_CACHE_DIR"
command -v uvx >/dev/null

{
    printf 'evaluatorRevision=%s\ncatalogRevision=%s\nproblem=%s\ncheckpoint=checkpoint_%s\n' \
        "$evaluator_revision" "$catalog_revision" "$problem" "$checkpoint"
    printf 'environment=configs/environments/local-py.yaml\nuvOffline=1\n'
    python3.12 --version
    uv --version
} > "$results/toolchain.txt"

cd "$scratch"
printf '%s' "$archive" | base64 -d > submission.tar
printf '%s  submission.tar\n' "$archive_sha256" > submission.sha256
sha256sum --check --strict submission.sha256
cp -- submission.sha256 "$results/"
tar -xf submission.tar -C submission

cd "$SCB_ROOT"
status=0
timeout --foreground --kill-after=5s 145s slop-code eval-snapshot \
    "$scratch/submission" -o "$scratch/eval" -p "$problem" -c "$checkpoint" \
    -e configs/environments/local-py.yaml \
    > "$results/slop-code.stdout" 2> "$results/slop-code.stderr" || status=$?
printf '%s\n' "$status" > "$results/slop-code.exit"

if [[ -f "$scratch/eval/evaluation.json" ]]; then
    cp -- "$scratch/eval/evaluation.json" "$results/"
fi
if [[ -f "$scratch/eval/evaluation/report.json" ]]; then
    mkdir "$results/evaluation"
    cp -- "$scratch/eval/evaluation/report.json" "$results/evaluation/"
fi

cd "$results"
if [[ -f evaluation.json && -f evaluation/report.json ]]; then
    sha256sum evaluation.json evaluation/report.json > reports.sha256
fi
if (( status != 0 )); then
    printf 'SCB CLI exited %s; see results/slop-code.stderr\n' "$status" >&2
    exit "$status"
fi
test -s evaluation.json && test -s evaluation/report.json
