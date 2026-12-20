# Offline runtime for the SCB grade fixture

Prepare the pinned evaluator, catalog and tools for the `scb-grade-fixture-offline` payload. Use the synthetic `eve_jump_planner` checkpoint 1 fixture accepted by `stageFixture`.

## Target and inputs

Prepare and test in an approved, isolated Linux **x86_64, glibc 2.39**
environment matching the Ubuntu 24.04 outer runner. Verify the actual worker
architecture, libc and Python 3.12 runtime. Build the virtual environment,
interpreter, uv binaries and wheel cache for this target. Keep ARM development
artifacts out of the bundle.

Use the evaluator at `de70a479acce7b565d2d0c772f48d7c881c15510`, its `uv.lock`,
and the catalog at `9cd9ca3a51c3d3e2a99d2488a25baf73a2204451`. The catalog
must include the tracked checkpoint data and all four declared `sde/` assets.
The test generates a deterministic non-solution with `../fixtures/synthetic-submission.cjs` using GNU tar. Verify it against the [pinned SHA-256](../fixtures/submission-pin.json).
The evaluator uses `configs/environments/local-py.yaml` unchanged.

In addition to the pinned source checkouts and approved target-compatible
Python 3.12.12 and uv/uvx 0.9.18, supply two separate, digest-inventoried
cache inputs:
- A target-native evaluator build cache already populated in uv 0.9.18's
  cache format for the unchanged `uv.lock` and its recorded sources. It must
  contain the locked distributions and any source distributions and
  transitive build dependencies needed for offline build isolation, including
  the evaluator's own editable build. Verify the populated uv cache with
  the clean offline sync in step 2.
- A curated runtime cache seed for the fixture's offline uvx and submission
  dependencies, to be restored into a separate private writable cache for
  the witness in steps 3–4.

Do not reuse controller caches or ship them wholesale. Before use, inspect
wheel tags **and contents**, including
wheels named `py3-none-any` (`antlr4-python3-runtime`, `func-timeout`, `peewee`
and `slop-code-bench`). Check native objects for x86-64, compatible glibc
symbol requirements and interpreter paths; inspect executable scripts for
target-compatible interpreters. Install shell utilities and Git on the target
or supply approved target binaries.

## Assemble and prove the layout offline

1. On the isolated target-equivalent builder, choose the absolute install
   prefix that would also be used on the worker. Each trusted local source
   must have all Git objects needed to clone and materialize the pinned
   checkout offline, including every tracked blob at the pin. Stop if any required
   object or asset is missing. Keep the build offline.
   From each verified, detached source pin, create a fresh shallow checkout
   via local file transport only, with lazy fetching disabled:
   `GIT_NO_LAZY_FETCH=1 GIT_ALLOW_PROTOCOL=file git clone --no-local --depth 1 --no-tags "$PINNED_SOURCE" "$DESTINATION"`.
   Remove the resulting `origin`, verify HEAD against the expected pin,
   and verify the tracked tree and required assets. Ship only the minimal
   Git data needed for the payload's pin and cleanliness checks, not the
   original repositories' metadata, alternates, configuration or history.
2. On the network-isolated target builder, start with fresh pinned checkouts
   and no existing `.venv`. Use a clean environment, empty private `HOME`
   and `TMPDIR`, and the approved tools on `PATH`. Set `SCB_ROOT` and
   `SCBENCH_PROBLEMS_PATH` to those checkouts. Copy the prepared evaluator
   build cache, preserving its uv directory layout, into a fresh private
   writable directory and set `UV_CACHE_DIR` to that copy. Do not make the
   runtime seed or any other cache available to the sync. Set `UV_OFFLINE=1`,
   `UV_PYTHON_DOWNLOADS=never` and `UV_LINK_MODE=copy`. In `SCB_ROOT`, run
   `uv sync --offline --locked --no-dev --python "$(command -v python3.12)"`.
   If sync reports a cache miss, stop and identify the missing evaluator
   build input; do not fetch, change the lock or bypass build isolation.
   Seal only the needed installed runtime, checkouts and separate curated
   runtime cache seed. Exclude the evaluator build cache, build scratch,
   credentials and unrelated files.
3. Restore the sealed files into a fresh target-equivalent environment at
   the same absolute paths, without access to the builder. Verify `.venv`
   interpreter links, the `slop-code` launcher shebang, editable install
   paths, shared libraries and cache paths. Do not rewrite the pinned source
   or assume a venv is relocatable. Point `UV_CACHE_DIR` at a private writable
   cache restored from the curated seed. Keep the source checkouts read-only
   for the witness.
4. In that restored environment, run the preflight below and then the
   existing witness from [README.md](README.md#offline-witness). Use the
   real fixture, Node 26, Bun 1.4.5, Cucumber.js 13.3.0 and local Fabro
   `526d61b` validation. Run all component steps together:
   `cucumber-js --require 'acceptance/*.steps.cjs' acceptance`. For this
   witness, leave `slop-code` off the initial `PATH`: the existing recorder
   forwards to the real pinned CLI and checks the exact invocation. Success
   requires the original collection and native evidence for 11 collected,
   0 passed, 11 failed, pytest exit 1 and no infrastructure failure.

Run this Bash preflight in the trusted, clean, offline environment **before**
building or running the fixture. Only the final three checks need the
provisioned cache.

```bash
set -eu
require_equal() {
    if [[ "$2" != "$3" ]]; then
        printf '%s: expected %s, got %s\n' "$1" "$3" "$2" >&2
        exit 1
    fi
}
require_equal target "$(uname -s)/$(uname -m)" Linux/x86_64
require_equal libc "$(getconf GNU_LIBC_VERSION)" 'glibc 2.39'
require_equal Python "$(python3.12 --version)" 'Python 3.12.12'
require_equal Python-ABI "$(python3.12 -c 'import sysconfig; print(sysconfig.get_config_var("SOABI"))')" \
    cpython-312-x86_64-linux-gnu
require_equal uv "$(uv --version | cut -d ' ' -f 1-2)" 'uv 0.9.18'
require_equal uvx "$(uvx --version | cut -d ' ' -f 1-2)" 'uvx 0.9.18'
test "${UV_OFFLINE:?Set UV_OFFLINE=1}" = 1
test -d "${UV_CACHE_DIR:?Supply the private offline cache}"
test -w "$UV_CACHE_DIR"
```

## Delivery boundary for separate review

At Fabro `526d61b`, the [server](https://github.com/fabro-sh/fabro/blob/526d61b9e513613c7eca03a8d2036cdc56ea63af/lib/apps/fabro-server/src/server/petri_runs.rs#L123-L183)
forwards the provider, literal environment, `image.docker` and Daytona
resources, not `image.dockerfile`. [Network resolution is separate](https://github.com/fabro-sh/fabro/blob/526d61b9e513613c7eca03a8d2036cdc56ea63af/lib/components/fabro-petri/src/engine.rs#L263-L273).
[Petri lowering](https://github.com/lithoscomputer/petri/blob/aaa924fbd620d3840501fd8f28b909645df7f639/crates/attractor/frontend/src/lower/mod.rs#L483-L516)
selects a nested container for `image.docker`. The
[sandbox executor](https://github.com/lithoscomputer/petri/blob/aaa924fbd620d3840501fd8f28b909645df7f639/crates/core/executor-sandbox/src/lib.rs#L377-L474)
applies the outer sandbox network policy at creation and invokes
[network verification](https://github.com/lithoscomputer/petri/blob/aaa924fbd620d3840501fd8f28b909645df7f639/crates/core/executor-sandbox/src/lib.rs#L199-L232)
before running work. Omit the image to use the outer runner; its
[snapshot selection](https://github.com/lithoscomputer/petri/blob/aaa924fbd620d3840501fd8f28b909645df7f639/crates/core/executor-sandbox/src/lib.rs#L607-L624)
is separate from network verification. The
[nested driver](https://github.com/lithoscomputer/sandbox-driver/blob/0a073809773b0ae007b316973d8c0993ca6a5d21/crates/sandbox-driver-daytona/src/nested/mod.rs#L160-L227)
can attempt a pull on a cache miss. Neither cache presence nor a registry
path under blocked network is established.

A future reviewed receiver would wait before the existing single grade stage,
using Fabro's [sandbox copy interface](https://github.com/fabro-sh/fabro/blob/526d61b9e513613c7eca03a8d2036cdc56ea63af/lib/apps/fabro-cli/src/commands/run/cp.rs#L26-L156)
(`fabro sandbox cp LOCAL RUN_ID:REMOTE_PATH`) and
[server handler](https://github.com/fabro-sh/fabro/blob/526d61b9e513613c7eca03a8d2036cdc56ea63af/lib/apps/fabro-server/src/server/handler/sandbox.rs#L717-L801).
This is controller-to-sandbox transfer, not worker network access. Commit to
a reviewed manifest digest in trusted receiver configuration before transfer.
The manifest fixes the target, install prefix, ordered chunk names, byte
lengths and SHA-256s, and the exact destination file allowlist with sizes,
digests and modes. Send sequential chunks of at most 1 MiB to a private inbox.
Before use, reject missing, extra, reordered or mismatched chunks and verify
the exact file set. Materialize only manifest-listed relative directories and
regular files into a fresh private root with bounded expansion. Reject
absolute paths, traversal, duplicate destinations, special files and archive
links; recreate only explicitly reviewed interpreter links from the trusted
layout, never from archive metadata. Publish readiness only after all checks.

That separate entry point must explicitly select `scb-grade-fixture-offline`,
use an explicit title to avoid title generation, and verify the resolved
configuration rather than relying on defaults that bundle values can
override. Bind `SCB_ROOT`, `SCBENCH_PROBLEMS_PATH`, `UV_CACHE_DIR`, `TMPDIR`
and trusted `PATH` explicitly for the unchanged grade payload. In that
worker, `PATH` must resolve `slop-code` to `$SCB_ROOT/.venv/bin/slop-code`
without the test recorder. Keep network blocked and credentials absent.
Before approving any use, measure transfer, restore, grading and cleanup
within **15 minutes total** and confirm peak scratch fits on the actual
worker, including chunks, restored files and grading scratch. Use measured
free space and the size of the sealed target runtime. Stop if space, time or
cleanup cannot be established.

Before remote handoff, provision the x86_64 bundle and receiver. Run the clean
sync and restored-layout grading check with the target-native build cache and
separate uvx/test cache seed.
