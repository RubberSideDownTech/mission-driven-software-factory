# What can an analyst conclude from one retained SCB run?

28 December 2026 · Current behavior at `bfdc5601e8768daa65a37ae01a0afea134357452` · Draft for review

**The analyst can reconstruct what was recorded without running the experiment again.** Three questions have different answers: Did the run finish? Which tests passed? Can we use those measurements in a comparison?

This is the baseline for replacing `scb analyze`, not a change request. The [analysis story](../../stories/read-one-scb-trial-for-comparison-a317e417-5226-47ae-bd6e-f257804c82ac.md) is Proposed. Its eight acceptance criteria (ACs) name the intended outcomes. The [CLI guidance in this revision](../../software/scb-analysis/help.ts) supplies the local rules below. The linked examples show particular checks, not exhaustive coverage. Source-only observations and uncertainties are separated at the end. No new execution, upstream policy verification or human acceptance is claimed.

## Read one stopped run

The [interrupted trial](../../software/scb-analysis/tests/ac-6.feature) and [expected report](../../software/scb-analysis/tests/ac-6.steps.cjs) (lines 218–255, 299–309) give a useful first readback.

| Checkpoint | What happened | What the analyst can say |
|---|---|---|
| 1 | Normal grading finished with failing tests. | A result exists. Not a strict solve. |
| 2 | The builder reported a timeout. The selected diagnostic result is 19/19. | All recorded tests passed. The run stopped. No normal solve credit. |
| 3 | Never started. | No grade, not zero passes. |

The command succeeds because it wrote the report. The run did not succeed. The strict solve rate is **0/3**, not 0/19 or 0/2. One normal and one diagnostic grade are observable. If no usable normal grade existed, the percentage would be **unavailable**, not 0%.

## What the command promises

### Open and protect the evidence · AC-1, 2, 8

- [Help](../../software/scb-analysis/tests/analyze-help.feature) exits 0, explains both directories and starts no analysis. It does not read the index even when given a run.
- [Analyze a relocated package](../../software/scb-analysis/tests/ac-2.feature) with `scb analyze --run ./trial --output ./analysis`. Read the v1 `problem-run.json`, report the run ID, problem, status, reason and planned checkpoints in order. Distinguish catalog, evaluator and factory revisions. Do not modify retained files, start workers or regrade. The CLI reads stored quality measurements; see the missing-report discrepancy below. Write `./analysis/report.json`, print its location and exit 0, even for a stopped run with missing observations.
- [Protect the destination](../../software/scb-analysis/tests/ac-8.feature). A missing required argument, occupied output or output resolving inside the run is a usage error (2). An unreadable index is an operational error (1). Explain the error and preserve inputs and previous reports. Resolve aliases before deciding where a path leads.

### Decide whether a grade exists · AC-2, 6

Follow [indexed evidence](../../software/scb-analysis/tests/ac-2-verdict-links.feature), not conventional file names, duplicate copies or the order in which files appear. Report links to attempts, measurements and verdicts are run-relative. Starting files and native evidence inside an attempt record are relative to that record.

| Distinguishing fact | Observable result |
|---|---|
| Evaluation valid, verdict link missing from index | Reject the invalid index. No report. |
| Link selected, file missing or unreadable | Keep the link and reason. No counts. Preserve other observations. |
| Selected and readable, but wrong problem or checkpoint, reported infrastructure failure, invalid pytest exit (other than 0 or 1), or malformed or inconsistent counts | Keep the verdict and reason. No usable correctness counts or solve credit. |
| Evaluation interrupted, partial file readable | Keep the reference, not a selected verdict. |
| Builder result missing, malformed or for another attempt | Keep any controller reason and readable evidence. No inferred launcher outcome. |

A matching, valid builder timeout and a controller deadline without that result are different observations. An inaccessible or escaping launcher result gives no outcome; an escaping indexed verdict, archive, checksum or graded-source path prevents publication of the report. See [interruption cases](../../software/scb-analysis/tests/ac-6.feature).

### Decide what passed · AC-4

For selected, readable verdicts the [count checks](../../software/scb-analysis/correctness.ts) reject negative or fractional category counts and passes above a category’s total. A reported pytest exit 1 can mean completed testing with failures, not an interrupted grade. Older aggregates need not contain every identity or exit field; the stricter inventory check below applies when triggered.

[Count tests and checkpoints separately](../../software/scb-analysis/tests/ac-4.feature). Strict includes all categories, isolated excludes Regression, core includes only Core. Report passed, total and fractional pass rate. One Core pass and one Regression failure give 1/2 strict, 1/1 isolated and 1/1 core. An empty metric earns no solve.

- Only a usable normal full pass earns that metric’s solve credit. Show diagnostic and unknown-purpose counts separately. Divide solves by **planned** checkpoints, express percentages on a 0–100 scale and distinguish missing coverage. A whole problem needs every planned strict solve; standalone evaluation is not applicable. See [unit examples](../../software/scb-analysis/tests/correctness.spec.ts).
- For pinned-offline evidence or a verdict declaring a collection hash, reconcile the adjacent native report, supported revisions, identities, outcomes and counts. Two collected identifiers and three executed outcomes can legitimately give 2/3: a spaced identifier omitted from collection still ran and failed. A substituted identity with unchanged totals invalidates the score. Preserve older aggregate-only counts as unchecked, not individually verified. See [inventory examples](../../software/scb-analysis/tests/inventory.spec.ts).

### Decide what can be compared · AC-3

[Archive integrity](../../software/scb-analysis/tests/ac-3.feature) and [source continuity](../../software/scb-analysis/tests/ac-3-continuity.feature) are separate. Check the indexed archive against its checksum; list unverified submissions and withhold their measurements from comparison without erasing recorded counts. An intact unindexed copy cannot rescue a mismatch. No submission is expected for explicitly unattempted work.

For a later line-driven checkpoint compare its **first** starting tree with the preceding graded tree. Identical trees match. A changed byte, mode or link can break the match even if the archive and a retry are intact. Supplied assets cannot stand in for either tree. Missing evidence means unavailable. Withhold a mismatched or unavailable handoff from comparisons even when the archive matches. No continuity check applies to the first checkpoint or explicitly unstarted work. Neither comparison proves which code ran.

### Account for quality, time and cost · AC-5, 7

- [Quality](../../software/scb-analysis/tests/ac-5.feature): report the available erosion, verbosity, AST-Grep and clone values per checkpoint, including for diagnostic grades when the evidence permits, with reasons for gaps. Report scorer, scope and units. [Incompatible definitions](../../software/scb-analysis/tests/quality.spec.ts) make the measurements unavailable with a reason and exclude them from the means, even when the report is readable. The [supported definition](../../software/scb-analysis/quality.ts) is scb-check 0.1.3 with `check --report --include-all` on the graded source tree. Only usable normal grades contribute to each metric’s mean fraction and contributor count; omit unavailable values and report a null mean for no contributors. Keep erosion and verbosity ratios separate from AST-Grep and clone line fractions. A degraded AST-Grep scan removes AST-Grep and verbosity, not valid clone and erosion results. A measured zero contributes. A measurement for another checkpoint cannot be counted twice.
- [Usage](../../software/scb-analysis/tests/ac-7.feature): follow ordered attempts by role, checkpoint and common run ID. Count retries and diagnostic work once, not inspection copies. In the [example inputs](../../software/scb-analysis/tests/ac-7.steps.cjs), 100 + 200 ms and $0.25 + $0.50 give 300 ms and $0.75 for the first checkpoint’s builders. A later subscription attempt adds 50 ms but cannot establish comparable API spend. Total builder time is 350 ms; controller time remains unknown.
- Use common attempt fields, never vendor fields, to reconstruct usage. Keep the native evidence link separate. For instance, the non-Fabro attempt contributes 30 input tokens from its common record, not the vendor’s 999. Retain requested versus observed provider, model and effort, plus actual billing basis. Read older records with explicit gaps. A recorded zero charge with missing billing basis does not establish zero API spend. Sum API charges only when every contributing attempt has an explicit API basis and a known amount. Keep input, output, cached and reasoning tokens separate. Missing measurements are not zero. Ambiguous attempt identity invalidates affected totals, not the independent role. A missing checkpoint record can invalidate totals; explicitly unstarted work adds nothing.

## Limits of the reconstruction

- **Missing quality report.** Analysis AC-5 allows raw reports or pinned scoring tools. [Evaluation AC-10](../../stories/evaluate-one-scb-problem-with-fabro-a78ab8d1-935f-4157-8f1a-e9b2b096e3e4.md#ac-10) says to use the identified tool on retained source if the report is absent. But the [CLI help test](../../software/scb-analysis/tests/help.test.ts) explicitly requires “Analysis does not rerun scoring tools.” The [quality reader](../../software/scb-analysis/quality.ts) marks missing raw reports or missing diagnostics unavailable. Preserve that observable response in a baseline replay. Whether someone should recover missing reports separately or the command should do it is unresolved.
- **Reader versus runner.** The retry examples exercise reading previous attempts, not dispatching them. The [Fabro task packet](../../stories/run-scb-through-fabro-5e67344e-74b3-4d7a-941e-dd25882b849e.md#task-packet) forbids automatic implementation and grading retries. The [controller](../../software/scb-problem/cli/run.ts) (166–300) launches at most one implementation per checkpoint. In isolated mode the [hard limits](../../software/scb-problem/cli/main.ts) (259–277) cover both per-checkpoint stages and the whole problem. The [remaining run budget](../../software/scb-problem/cli/experiment-time.ts) (57–70) can shorten or prevent a stage, including diagnosis, after reserving overhead and cleanup. Missing a time target alone does not stop work. The [evaluation story](../../stories/evaluate-one-scb-problem-with-fabro-a78ab8d1-935f-4157-8f1a-e9b2b096e3e4.md#ac-6) referring to permitted retries does not grant any here. With a completed implementation, a valid failing grade can permit progression. A reported timeout can yield one diagnostic grade if safe and feasible, then stops the run. [Controlled progression](../../software/scb-problem/cli/acceptance/ac-3.feature) and [isolated timing examples](../../software/scb-problem/cli/acceptance/ac-limits.feature) use different paths.
- **Evidence versus attribution.** The [report](../../software/scb-analysis/report.ts) (196–251, 269–310) exposes recorded measurements but does not independently compare the last attempt’s snapshot to the submitted-source digest. Do not infer this stronger guarantee from a matched archive. This does not show an actual wrong submission.
- **Implementation versus promise.** The [summary](../../software/scb-analysis/correctness.ts) (113–131) uses a numerical tolerance near 1. The documentation says full pass. That tolerance is an implementation observation, not a new domain rule. Likewise the [commissioning consumer](../../software/scb-problem/fabro-grade/commission.steps.cjs) compares repeated reports byte for byte; that does not establish a cross-version formatting promise.

## How to check the baseline

At the revision above, count each ordinary scenario and each non-header Examples row once in the ten linked analysis features: 3 help, 18 reconstruction, 34 traceability, 14 correctness, 2 quality, 11 interruptions, 14 usage and 12 protection cases. That is **108 examples**, grouped by file rather than repeated for secondary ACs. This is a static inventory, not a pass rate.

Before changing functionality, check the examples against the frozen reference. In particular, [erosion inputs](../../software/scb-analysis/tests/ac-5.steps.cjs) are all 0.5, so selecting the first instead of averaging would give the same answer there. The usage example’s stage durations equal the attempt sums. Vary the values independently while preserving the rule. A replacement must be able to get those distinctions right without reading the old implementation. Keep proposed changes out of this comparison.
