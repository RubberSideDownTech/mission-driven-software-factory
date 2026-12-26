# Identical reports from different evidence

26 December 2026 · Offline check for the [independent handoff](../experiments/commission-scb-lab.md#independent-handoff).

Could we retire the original runner and still read a v1 trial? We generated the [three-checkpoint synthetic archive](../../software/scb-analysis/tests/synthetic-trial.cjs) at `e418b20`, kept the original analysis and moved a copy of the trial. The newer analysis at `937a280` reproduced the old fields, including 0/3 strict, 0/3 isolated and 2/3 core solves. No quality reports contributed. The new inventory field explicitly said the older aggregate verdicts were unchecked.

**The negative control mattered.** We deleted the second checkpoint’s checksum and appended one byte to the third archive. The recorded counts still agreed. So did everything else in the report. The reader followed the verdicts but did not check the archive bytes.

At `a3bb09f`, the counts still agree. The changed trial now lists checkpoints two and three under `unverifiedSubmissions`: the second check is unavailable and the third is a mismatch. The intact copy lists neither. The [archive checks](../../software/scb-analysis/tests/ac-3.feature) also leave an intact, unindexed copy nearby. The reader must not use it as a substitute.

## How to repeat the comparison

In separate temporary exports, use the old revision’s fixture and its synthetic submission helper. With Node, copy the directory returned by `require("./software/scb-analysis/tests/synthetic-trial.cjs")` recursively before the process exits. Retain the original report using the old `analyze` function. Remove the old export and move the trial. Make a second copy for the negative control above. The index names the files to change.

We tried the new analysis module alone with Bun, no automatic installs and an empty PATH. We also ran `scb analyze --run ./trial --output ./analysis` with just Bun and scb on PATH. That export included `software/scb-analysis/`, the scb executable, its package files and the CLI’s main, request, preflight, problems and experiment-time modules. We installed the locked YAML dependency from the local npm cache. Neither export needed runner implementations. This was a dependency check, not operating-system isolation or a fresh image build.

For each condition, run twice into new destinations. We got byte-identical reports within each pair. Retained file hashes were unchanged by analysis. Compare original report fields separately from the new inventory and archive checks.

**Limit.** Withhold unverified submissions from comparisons. A digest match confirms agreement with the retained checksum, not who supplied either file. Replacing both could still pass. The reader did not unpack submissions, establish what ran or check continuity across checkpoints. Before commissioning, test that a changed carried file is distinguishable from an unavailable starting tree. Repeatability alone would miss that difference too.
