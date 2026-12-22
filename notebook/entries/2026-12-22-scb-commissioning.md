# Can we trust a repeatable SCB report?

2026-12-22 · **Rebuild the lab before starting the 36-problem baseline.** We can run one problem end to end. We also reproduced a wrong measurement exactly.

The [commissioning brief](../experiments/commission-scb-lab.md) predicted that a fresh analyst could reconstruct a trial after worker disposal. We tested replay ourselves, not yet the independent handoff. We used `cfgpipe` for development, not as a held-out comparison with Codex.

## What we observed

The first live six-checkpoint run graded locally. At `58411c8`, Fabro dispatched two Daytona workers per checkpoint: [one plain doer](../../software/available-assembly-lines/plain-doer/README.md) and a separate offline grader. We requested GPT 6 SOL at medium effort, without a reviewer or repair loop. The workers installed grading tools from a package we prepared separately, not from a clean devcontainer build.

An earlier transfer stopped at checkpoint four. Analysis counted three grades and left the fourth unselected. We allowed retries of individual file chunks before grading starts, not retries of the solution. The fresh run completed all six checkpoints in 32 minutes. It solved six on core tests, four on isolated tests and two on all tests. A completed experiment did not mean a solved problem.

We checked source continuity, six archive digests and twelve distinct worker receipts. Fabro confirmed removal; we did not independently check Daytona’s inventory. Two analyses, one from a relocated copy, produced identical reports. Effective reasoning effort remained unknown.

The six private doer attempt records include elapsed time and token counts for input, output, cache reads and reasoning. The [launcher](../../software/available-assembly-lines/plain-doer/evidence.ts) records neither a billing basis nor a per-attempt charge. We used subscription access. Applying API prices to those counts would give an estimate, not the amount billed.

## What replay missed

All six scorer logs warned that AST-Grep failed. The scorer still exited successfully. We reproduced the failure through a symlink and the successful scan with the scorer’s own executable directory on PATH. Rescoring the same six source trees with `scb-check` 0.1.3 changed mean verbosity from 0.010 to 0.231. Mean erosion stayed at 0.597. **Replay checked consistency, not whether the scanner ran.**

The [repair](../../software/scb-analysis/quality.ts) excludes degraded measurements from means. A Daytona regrade of checkpoint six matched the independent local rescore. At `78f5506`, `scb doctor` detected a known AST-Grep finding. For a private audit, compare the December 22 interrupted and completed run indexes, native reports, scorer diagnostics and separate rescores. Keep the originals unchanged.

## Next check

We had no Docker engine to test a rebuild. Follow the [clean-rebuild procedure](../../software/scb-problem/fabro-grade/deployment.md) without the prior package. Ask the [operator](2026-12-19-steel-thread.md) what to do next before explaining the report. Have a fresh analyst reconstruct the relocated trial without the operator’s notes. Reconcile missing measurements or workers before scaling. All 36 plans loaded; that does not establish that all 36 can be graded.
