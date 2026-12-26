# How does one plain doer compare with Codex on SCB?

Calibrate the next experiment before adding review or repair. Compare one pass of [plain-doer](../../software/available-assembly-lines/plain-doer/README.md) with the [SCB leaderboard](https://www.scbench.ai/leaderboard) row for GPT-6 Sol Medium, Codex 0.155.1: strict 15.31%, isolated 25.51%, erosion 0.789, verbosity 0.391. This is a reference, not a controlled test of the harness.

**Prediction:** the doer will lose more percentage points against Codex on strict than on isolated solves. Compare counts to avoid rounding: at 196 checkpoints the published rates imply 30 strict and 50 isolated solves. Support requires at least 21 more isolated than strict solves locally. A tie at 20 or any smaller gap counts against the prediction. If the reference denominator or scoring cannot be matched, leave the prediction unresolved. If the gap widens, inspect regression failures first. Otherwise examine isolated failures before choosing a technique to test. Neither outcome establishes a cause.

## One pass

Use all [36 problems](https://www.scbench.ai/problems), 196 checkpoints. Freeze the private roster, development labels, software and tool revisions, timeouts and scoring before dispatch. Run `cfgpipe` first as development, then dispatch the remaining problems in catalog order. Count that first trial once, never reuse historical scores. This is descriptive calibration, not held-out confirmation.

Follow [commissioning](commission-scb-lab.md) and the [deployment checks](../../software/scb-problem/fabro-grade/deployment.md). The synthetic doctor probe earns no score. Before scaling, verify disposal, independent reconstruction and recovery without rerunning finished work. Use isolated workers, subscription-only GPT-6 Sol Medium, one fresh doer per checkpoint, previous graded source only, no grader feedback or retries for score.

**Scheduling amendment during problem 1:** instead of running every problem alone, run the next two together after commissioning. Keep checkpoints sequential within each problem. Give each problem a separate private directory and check that attempts, graded source and worker receipts belong to that problem. Only increase to batches of at most four if both trials reconcile, capacity permits and there is no sign of contention affecting timing or grades. Record overlaps and limits; if contention is suspected, stop new dispatches and investigate before pooling results. Do not rerun affected attempts.

Pause on quota exhaustion. Keep every attempt. After reset, reconcile partial work before proceeding; never restart a completed checkpoint. Stop for ambiguous dispatch, missing evidence, an unconfirmed route or cleanup, or a changed configuration. If safe continuation is unavailable, report the interruption rather than substituting a result.

## Readout

Pool [normal grades](../../software/scb-analysis/README.md) by checkpoint, not problem. Report strict and isolated solves out of 196 and mean erosion and verbosity with coverage. Separate missing, diagnostic and interrupted results. With incomplete grades or unresolved scoring differences, withhold the comparison and investigate. Check evaluator revisions, test categories, file scope, aggregation, effort and limits before interpreting differences.

Keep the roster, operator notes, attempts, snapshots, grades, diagnostics, usage and release receipts in the private experiment store. Record aggregate results and limitations in a dated [entry](../entries/), distinguishing subscription usage from any published API price.
