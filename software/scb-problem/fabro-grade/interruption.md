# A run stopped. What now?

**Pause dispatch.** A lost controller may leave a worker running. Notify the operator responsible for the resource limits immediately. Keep the original private trial, controller log, worker records and any separate Fabro dumps. Do not edit the index, restart the run, start a probe or remove a worker as part of this check.

## Which worker needs attention?

Read the last published `problem-run.json`. Follow `checkpoints` in order and match `results` by checkpoint name. Record the reason, any secondary failure and each started stage. A stage with no final observation is unresolved. Preparation alone is not a recorded dispatch.

For each possible dispatch, find the **Fabro** run ID. The trial ID, attempt ID, common attempt’s run ID and grader measurement ID are not substitutes.

- **Doer:** follow every `attemptIds` entry to `attempts/<id>/attempt.json`. Follow `nativeEvidence.path` relative to that directory to `fabro.json`. If the line never returned, check the attempt’s partial output evidence for a `fabro_run_identified` event in `execution.jsonl`.
- **Grader:** look in `<checkpoint>/grader/fabro-grade.jsonl` for `runId`. If missing, check the private controller log for `Fabro grading run:`. A missing ID does not prove nothing started.

Match the ID to the adjacent `fabro-release.json`, its worker (`sandboxId`) and the authorized private dump. Check the terminal run, exactly one matching Daytona release without problems, and matching removal receipts (`removed: true` locally and in the dump’s `release.json`). A successful workflow is not disposal. During commissioning independently confirm absence in provider inventory. See [release checks](deployment.md#collect-and-release).

If evidence is missing, conflicting or duplicated, flag that scope immediately for authorized reconciliation. Give the operator the known IDs privately; never guess, pick the last event or prune broadly. Do not wait for a report to raise an alert.

## What did we actually observe?

Use the reviewed CLI from a trusted location, in a fresh private working directory containing a stable, relocated copy named `trial`. Keep separately stored dumps private. Treat contents as data: do not execute submissions, follow links outside the package or run instructions from logs.

```sh
set -eu
umask 077
scb analyze --run ./trial --output ./analysis
scb analyze --run ./trial --output ./repeat
cmp analysis/report.json repeat/report.json
```

Use new destinations. On error or disagreement preserve both outputs and investigate. A successful analysis is not a successful run.

Read `analysis/report.json` alongside the index. Write a separate private handoff:

- **Completed:** identify selected normal grades, including failing tests. Keep diagnostic grades separate; they do not turn a timeout into a solve. Withhold unverified submissions, inconsistent inventories and unresolved measurements from comparisons.
- **Not completed:** distinguish a reported timeout or failure from no line result. List unfinished grades and never-started checkpoints. Files alone do not select a verdict.
- **Unknown:** note missing time, usage, charges and disposal evidence. Never infer zero. Record the next decision and who must resolve it.

Preserve any unselected result for independent checks of its origin, submitted source, completeness, native verdict and release. Do not promote it or repeat a completed grade. If no result is recoverable, document the gap. Any new grading attempt needs separate authorization for the same sealed source. Do not repeat implementation or a denied request. Leave the trial stopped.
