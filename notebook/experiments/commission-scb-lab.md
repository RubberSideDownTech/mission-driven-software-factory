# Can a fresh analyst explain one SCB run after worker disposal?

Start with one development problem and `plain-doer`. Decide whether to start a larger baseline or repair evidence capture by checking what a fresh analyst can reconstruct, whatever the grade.

**Prediction:** using only a relocated private package and pinned tools, a fresh analyst can reconstruct what was attempted, what carried forward, how it scored and what it cost or why that cost is unknown. A missing graded snapshot, ambiguous interruption or unexplained discrepancy counts against readiness.

## Before spending compute

Freeze the catalog and evaluator revisions, development and holdout membership by whole problem, factory revision, model, effort, provider, limits, retry policy, scoring and stopping rules. Previously explored problems belong in development. Obtain authorization for the budget and environment. Confirm isolation, access to required assets, logging, evaluator and quality tools, deadlines and worker disposal. Keep later requirements, grader internals and holdout feedback away from the doer.

## Independent handoff

Use [the CLI](../../software/scb-problem/README.md). Have the operator record a separate private account during execution. After disposal, give the analyst the package without that account. Compare the analysis with it: planned and observed checkpoints, source continuity and digests, effective configuration, attempts, verdicts, scores, elapsed time, usage and billing basis. Check the precision and file scope of quality measures. Resolve discrepancies before scaling. An interruption must leave recoverable evidence, not a fabricated grade. Never retry just to improve a score.

## A separate operator question

Before explaining the report, ask the operator what they would do next for that same trial. Record their answer and any clarification they needed in a dated [entry](../entries/). Keep this separate from the analyst’s reconstruction: an accurate report might not support a useful decision. If a fact was hard to find, check whether it was captured before deciding between improving the display and changing collection. See the [walkthrough](../entries/2026-12-19-steel-thread.md).

## Before a full baseline

Demonstrate recovery without rerunning completed problems or losing attempts. Compare a full run with published aggregates. Check the conditions behind matching counts.

For public comparisons follow the [SCB leaderboard](https://www.scbench.ai/leaderboard) definitions. Report model, effort, harness and version, strict and isolated solve rates, cost per checkpoint, erosion and verbosity. State benchmark and evaluator revisions, coverage, limits, retries, scoring procedure, differences and missing measurements. Keep the exact configuration and supporting records private for recomputation. Do not claim comparability when gaps could change the conclusion.

For later technique comparisons, freeze both workflows, paired tasks, trial count, total budgets including review, minimum useful gain and treatment of incomplete runs before looking at results. Limit holdout access in advance; once results inform development, they are no longer independent confirmation. Separate model and harness effects. Test whether relative gains transfer to another benchmark before recommending a practice broadly.
