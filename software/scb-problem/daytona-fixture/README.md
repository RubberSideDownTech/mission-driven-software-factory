# Offline SCB grade fixture

This AC-2 check verifies a [synthetic submission](../fixtures/testing.md) against a pinned digest. The graph runs one timed script
with no retries or model, no clone or run branch, and blocked network. The
script starts the pinned `slop-code eval-snapshot` once in the pinned evaluator
checkout, using `configs/environments/local-py.yaml`. The payload selects
`slop-code` from `PATH`; deployment must supply a trusted `PATH` that resolves
that name only to the pinned checkout's `.venv/bin/slop-code`. The native reports
retain the completed failing grade: 11 tests collected, 0 passed, 11 failed,
pytest exit 1, no infrastructure failure.

## Offline witness

From `software/scb-problem/daytona-fixture/`, in the pre-isolated devcontainer
with a read-only checkout, unprivileged UID, no network or credentials, and
writable `TMPDIR`, run:

```sh
bun check --no-script
bun test ./ac-2.spec.ts
cucumber-js --require 'acceptance/*.steps.cjs' acceptance
```

Use the provisioned Bun 1.4.5, Node 26, Cucumber.js 13.3.0 and Fabro
`526d61b` on `PATH`. The grade scenario checks the rendered payload for one
PATH-based CLI call and no direct grader call. A test-private executable
first on `PATH` records the working directory, target executable and full
argument vector for every call before forwarding unchanged to the real pinned
CLI. Fabro validates the graph locally with `validate --no-upgrade-check`.
See the [offline runtime provisioning recipe](RUNTIME.md) for preparing and
checking the target-compatible tools and inputs.
Provision `SCB_ROOT` and `SCBENCH_PROBLEMS_PATH` as read-only, clean Git
checkouts at the revisions in `fixture.ts`, including the evaluator's working
`.venv` and the catalog's fixture assets. Supply a warmed, writable
`UV_CACHE_DIR`, set `UV_OFFLINE=1`, and put `python3.12`, `uv`, `uvx` and the
shell utilities on `PATH`. The script runs offline with private scratch, `HOME` and `TMPDIR`.

## Retained evidence and remote limits

`stageFixture` writes the graph and configuration to a fresh staging directory.
For an authorized remote preflight or run, explicitly select
`--environment scb-grade-fixture-offline` with the staged `workflow.toml`. Require
operator-protected preflight to confirm the resolved environment blocks
network, exposes no credentials or unrelated files, has the pinned offline
toolchain and trusted `PATH` mapping, and enforces the deadline and disposal
policy. The payload uses GNU `timeout --foreground` without creating a process
group; the runner must bound and clean up the entire process tree.
Verify disposal in Daytona after termination.

For an already authorized run, retrieve only allowlisted artifacts to a
new private directory. With Fabro `526d61b`, the staged command is `grade@1`
and its first and only attempt is retry `1`. For example, from the controller:

```sh
mkdir -m 700 retrieved
mkdir -m 700 retrieved/evaluation
fabro artifact cp RUN_ID:results/evaluation.json retrieved/ --stage grade@1 --retry 1
fabro artifact cp RUN_ID:results/evaluation/report.json retrieved/evaluation/ --stage grade@1 --retry 1
for name in submission.sha256 reports.sha256 toolchain.txt slop-code.exit slop-code.stdout slop-code.stderr; do
  fabro artifact cp "RUN_ID:results/$name" retrieved/ --stage grade@1 --retry 1
done
```

Apply `verifyFixtureEvidence` independently to the retrieved directory.
It recomputes both report checksums, checks target, collection and counts,
and checks category membership against pinned digests. The two original reports must agree
on individual outcomes. Checksums detect changes to the copies. Use partial
evidence for diagnosis and record a grade only when both reports pass verification.
