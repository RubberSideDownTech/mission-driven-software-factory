# Commissioning cfgpipe with Fabro

**If a run stops, [follow the interruption procedure](interruption.md) before doing anything else.**

Use the **devcontainer terminal command** `scb` after rebuilding. It selects a trusted Fabro grader automatically. The repo entry point outside this deployment still requires explicit configuration. No Daytona SDK, separate API key, custom Daytona image, or local execution of submissions is required.

## Operator prerequisites

Use a trusted checkout, Docker BuildKit with Linux AMD64 build support (emulation on ARM hosts), network access at build time and enough space for the evaluator, catalog, compressed runtime and private experiments. The AMD64 build stage creates an offline installation package, **not** a deployed image. It pins the SCB checkouts, Python, uv, Bun, scorer and test dependencies. To fit the default worker, it installs the dependencies for Python snapshot evaluation, not the upstream agent, dashboard or notebook suites. For a controlled test outside the rebuilt devcontainer only, SCB_FABRO_RUNTIME can name a trusted directory containing grade.tar.xz, grade.sha256 and grade.kib in place of /opt. Treat these as trusted executable inputs, never as submission data. Rebuild after changing these inputs. The grader receives the controller's committed CLI from Git HEAD. Run only reviewed revisions.

### Check the offline package before dispatch

From the repository root, build the offline stage alone with `docker buildx build --platform linux/amd64 --target offline --no-cache --progress=plain .devcontainer`. This downloads build inputs but starts no grading worker. A successful build checks the recipe. It does **not** replace the package in a running devcontainer. Rebuild the devcontainer and run `(cd /opt && sha256sum -c grade.sha256 && cat grade.sha256 grade.kib)`. Keep the digest and expanded size with the experiment. A fresh build need not be byte-identical. Do not change packages mid-experiment.

The [scorer](../../../.devcontainer/offline/scorer-requirements.txt) and [test and project](../../../.devcontainer/offline/seed-requirements.txt) lists pin the Python 3.12 Linux x86-64 wheels by version and SHA-256. The build prepares the cache with both pip-style installs and project sync. It also obtains resolver metadata for projects supporting earlier Python versions. In a network-disabled layer, the grading account checks fresh copies of that cache. Require the pinned install, offline locks, locked syncs, environment checks and installed versions to agree. The 3.10 and 3.11 cases vary the minimum declared Python, not the worker interpreter. The checks do not cover arbitrary submission dependencies or establish that the native grader launched successfully.

If a dependency is missing, distinguish a missing worker wheel from missing resolver metadata. Reproduce with a synthetic project, check the selected versions on the worker platform, then review the pins and rebuild. Never install from the network while grading or treat a failed setup as a failed test.

### Fabro access

Use Fabro client and server 0.423.0-nightly.0 (526d61b). Sign in to the approved deployment. The server owns the Daytona integration. Confirm [plain-doer subscription and registration](../../available-assembly-lines/plain-doer/README.md). The infrastructure owner must provision a separate `scb-grader` environment in the Fabro registry: Daytona provider, default outer runner, no nested image, network blocked with empty allowlist, no env injection, no preservation, stop on terminal. Do not repurpose another registration without approval. No registered Dockerfile is needed. At this revision [Fabro does not pass image.dockerfile to Petri](https://github.com/fabro-sh/fabro/blob/526d61b9e513613c7eca03a8d2036cdc56ea63af/lib/apps/fabro-server/src/server/petri_runs.rs#L123-L183).

Confirm provider capacity, independent limits, storage policy and cleanup access before dispatch. Neither the controller timeout nor the environment's requested idle timer provides a hard worker TTL. The [pinned executor](https://github.com/lithoscomputer/petri/blob/aaa924fbd620d3840501fd8f28b909645df7f639/crates/core/executor-sandbox/src/lib.rs) sets its own sandbox timers. Stop and reconcile ambiguous operations, including allocation errors, before dispatching again.

## Time settings for an experiment

Use `scb run --help` to see defaults and valid overrides. Set them in the environment of that invocation, never in the submitted task. Before dispatch confirm independent provider controls, including a hard lifetime and sufficient time for cleanup. A selected time limit is not authorization. The run clock begins before catalog and installation checks. The controller reduces a stage's execution window when necessary to fit its overhead and cleanup within the remaining run limit. It does not shorten the window to meet a target.

After relocation read `settings` and `results[].timing` in `problem-run.json`. A null stage timing means no dispatch recorded. A window without an elapsed time means no final observation: reconcile the attempt, worker, release and any retained artifact before deciding what to do. The run's elapsed time is also null after a lost controller. Positive deviations are over target, in milliseconds. Stage times include the controller handoff and worker release, not just computation. The doer records its workflow and limits in private evidence. The grader retains its evaluation and scoring process observations in `worker-time.json` (under `incomplete/` for an incomplete package); the supervisor records `deadlineFired` when it intervenes. A signal alone does not identify its cause. The grader reserves exits 70–75 for the deadline reasons listed by `scb run --help`; if disposal also fails, check the private grading journal and reconcile release first. These are not billing observations.

## Startup and cleanup

The grader is one script-only graph node with no retries. Before starting, the controller checks the submitted graph, provider, blocked network, absence of models, hooks, environment injection and cloning. It uploads a SHA-256-bound package in 1 MiB chunks via Fabro, with up to four copies in flight. Initial contact can wait for startup. After contact a failed chunk may be recopied twice at the same destination within the original deadline. Only after all copies succeed is the ready marker sent once. The worker checks the assembled digest before installing anything. The root bootstrap requires the default x86-64 Linux runner with bash, git, tar, xz, coreutils (including chroot), mount, setpriv, unshare and ip. Grading requires a new network namespace with only loopback, independently of provider network blocking. The worker compiles the write guard from the same Git revision as the CLI. It needs gcc and Linux headers. It checks free space, transfer and runtime digests, installs at a fixed prefix, drops privileges and runs the CLI evaluator. Source travels as data, not executable installation instructions. The sandbox cannot download missing packages. Linux Landlock ABI 3 or later is required for the inner uv write guard. Transfer is limited to 315 seconds. Single-stage grading keeps the 550-second node limit. In an isolated whole-problem experiment the node allows the selected evaluation and scoring window plus 450 seconds for transfer, installation and packaging. The experiment bootstrap caps installation at 410 seconds including transfer. Offline cache setup must finish within 420 seconds of bootstrap start or evaluation cannot begin. The remainder of the 450-second node allowance covers launch and packaging. The controller keeps a separate 30 seconds for collection and a further 120 seconds outside grading for release. If startup or upload fails before the ready marker is confirmed, the controller waits at most 30 seconds within remaining operational time before trying disposal. If disposal is uncertain, stop and reconcile. Measure actual capacity and restore time on the target before scaling.

Storage preflight reserves 1 GiB beyond the larger of two peaks: two copies of the transfer, or one transfer plus the expanded runtime. The bootstrap checks free space on both `/tmp` and `/opt`, removes the outer archive before unpacking the runtime and releases the compressed runtime before grading. It checks for at least 1 GiB free on `/tmp` again before starting the evaluator. This allowance covers working copies and temporary files, not a guarantee that every submission fits. On a storage failure, stop and reconcile disposal. Do not bypass the check.

The guard permits writes in private scratch and in existing numbered pytest directories identified by the evaluator’s submission arguments or working directory. It does not grant the parent or the worker's shared temporary directory. Before dropping privileges the bootstrap creates a private mount namespace and filesystem root. The grader uses `/job` for the working tree, cache and evidence. A fixed link at `/tmp` names a directory created exclusively for each guarded submission command on a 64 MiB temporary filesystem. The directory is removed after the command; a concurrent or stale directory stops grading. Programs invoked by that command share it. Separate invocations do not. If a test requires temporary files to persist across commands or exceeds the available space, withhold that measurement. Do not grant shared storage instead.

For a command using numbered pytest directories, the forwarder sets the shared session aside in the disposable evaluation workspace, presents only the selected directories under a fresh parent at the original path, then restores them to the shared session. Only the temporary parent is writable, not the original session. A program can create and read a sibling output during that command. It must put results meant for the evaluator or later commands inside the selected directories. Do not use this mode for parallel pytest workers, tests needing other session files or persistent sibling output. An incomplete handoff leaves the guard audit unfinished and prevents accepting a grade.

A positive fixture count in `uv-guard.jsonl` records access granted, not proof that all required operations succeeded. If a required write appears blocked, stop and preserve the native report for diagnosis. Do not interpret it as a verified measurement or grant a shared directory. Check the guarded project setup and environment receipts separately from application exit codes.

To exercise the [fixed-name and sibling regression](private-tmp.feature) on a reviewed commit, obtain approval for one supervised billable grader. In a private terminal with the client, offline package and private TMPDIR configured, from `software/scb-problem/fabro-grade/` run `SCB_TMP_PROBE=approved ../../node_modules/.bin/cucumber-js --require private-tmp.steps.cjs private-tmp.feature`. Check the retained evidence and disposal receipt before advancing. This does not start a doer or establish that temporary files persist across commands.

### Check the native test evidence

The [pinned collection parser](https://github.com/SprocketLab/slop-code-bench/blob/de70a479acce7b565d2d0c772f48d7c881c15510/src/slop_code/evaluation/collection.py#L190-L226) ignores identifiers containing spaces. Its [merge](https://github.com/SprocketLab/slop-code-bench/blob/de70a479acce7b565d2d0c772f48d7c881c15510/src/slop_code/evaluation/collection.py#L401-L453) still counts the outcomes of those tests. Do not compare the inventory count directly to the sum of category totals. The lab reconstructs the inventory from the native execution report and checks the collection hash and count. Separately it matches each checkpoint, identifier, category and outcome to the grouped verdict and verifies the summary and category counts. This checks consistency, not the origin of the evidence or the absence of interference.

Grading stops on an unexplained difference. After relocation, `scb analyze` repeats the check for pinned-offline runs using `report.json` beside the selected verdict. Inspect each checkpoint’s `inventory` and `correctness`. An unavailable inventory withholds counts, not the native evidence. Investigate missing files, unsupported test formats or contradictory reports before using the measurement. A legacy `not_checked` observation is not verified.

### Collect and release

Grade results can exceed Fabro’s 10 MiB per-artifact limit. The worker splits the result into parts of at most 8 MiB and writes the total length and SHA-256 to `scb-result.json`. The controller collects only the declared artifact names, within one 30-second collection window and the remaining grading budget. A missing part, a digest mismatch or a package over 96 MiB stops collection. Treat this as an incomplete measurement, not a test failure. The controller unpacks a verified package only after confirming disposal.

If grading fails after producing files, the worker can still finish its transport job. On confirmed removal, the controller puts such a package under `incomplete/` and fails the grade. A guard rejection keeps the native reports and reason under `diagnostics/` alongside the guard audit in the enclosing directory. These files are for investigation only. A successful Fabro job is not a successful evaluation. Loss of the worker or a failed transfer can prevent retrieval; inspect the private archive and do not assume a verdict.

For either worker, a missing or duplicate release event for the run, a worker mismatch or a nonempty or malformed release `problems` list requires reconciliation. Even a `succeeded` release can report a stop problem. In these cases the ordinary path stops before removal. Keep the original dump, including conflicting events. Do not pick the last event, issue another run or assume a worker is gone. Escalate to the operator with the exact run and worker identities where known. A missing identity is itself unresolved.

A terminal Fabro status is not proof of disposal. [Petri retention is Always](https://github.com/fabro-sh/fabro/blob/526d61b9e513613c7eca03a8d2036cdc56ea63af/lib/components/fabro-petri/src/engine.rs). For new lab jobs the controller dumps the terminal record privately to `~/.factory-traces/scb/<run-id>`, checks the matching Daytona release event and asks Fabro to remove **that run only**, without force. This removes the server-side history as well as requesting [provider pruning](https://github.com/fabro-sh/fabro/blob/526d61b9e513613c7eca03a8d2036cdc56ea63af/lib/apps/fabro-server/src/server.rs). Keep the dump private. Require matching `fabro-release.json` receipts. They attest to the Fabro response, not an independent query of Daytona. Confirm the recorded sandbox IDs are gone in provider inventory during commissioning. Missing receipts, timeouts or a retained worker require operator reconciliation. Never use a broad prune for this.

## Acceptance on a clean rebuild

Open a private terminal, check the mounted trace store and run:

```bash
set -eu
umask 077
cd "$(mktemp -d)"
scb doctor
scb run --problem cfgpipe --assembly-line plain-doer --output ./trial
scb analyze --run ./trial --output ./analysis
scb analyze --run ./trial --output ./again
cmp analysis/report.json again/report.json
for i in 1 2 3 4 5 6; do
  (cd "trial/checkpoint_$i/grader" && sha256sum -c submission.sha256)
done
```

As an alternative to the manual commands, from `software/scb-problem/fabro-grade/` use
`SCB_COMMISSION=approved ../../node_modules/.bin/cucumber-js --require commission.steps.cjs commission.feature`
only with approval for the same live work. It prints the private results path. Do not run both for a single budget. The test checks receipts; independently verify provider inventory.

Doctor starts a billable grader, not a model. The run can spend six model attempts and six grades. Require six distinct doer and six distinct grader worker identities, matching native reports and scores, confirmed cleanup and repeatable analysis. Verify from a relocated private copy after disposal. Preserve the whole trial privately before rebuilding. A stopped run can still be analyzed; it is not a successful commissioning run.
