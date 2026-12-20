# Does composing review loops improve software enough to justify the cost?

Proposed benchmark experiment · Revisit after [commissioning the lab](commission-scb-lab.md). Keep factory review and approval rules in force.

## What we want to learn

A human chooses a problem, agrees on a useful outcome and reviews the resulting software. We can ask agents to refine the requirements, review the implementation or both. Each handoff might catch mistakes, but it also consumes time and can send work back to the wrong person. Which handoff, if any, is worth keeping?

[SlopCodeBench (SCB)](../../domain/references.md#agentic-knowledge--open-source-prior-art) supplies evolving requirements and a grader. We can test a workflow without also asking it to choose the problem. [DR-0002](../../decisions/0002-validate-artifacts-at-handoff.md) describes independent review of one artifact; the benefit of combining reviews is the open question.

**Prediction:** Under equal total limits, adding independent implementation review to a workflow that already reviews requirements will improve the planned whole-problem SCB score enough to justify the extra cost and time. A tie or worse score, or a gain below the agreed threshold, counts against adding that loop for this case.

## Smallest informative comparison

First show that a fresh analyst can reconstruct a whole trial after worker disposal. Comparing a plain coding agent with a Fabro doer using raw checkpoints tests the harness, **not** the value of composing reviews.

For the prediction, use one paired development trial on the same easy problem. Keep the builder, model, harness revision, original checkpoints, grader and total limits fixed. Give both builders the same independently reviewed interpretation of each checkpoint alongside the original. Count requirements work against both budgets.

- **Control:** The builder implements and self-tests. No independent code review before grading.
- **Candidate:** An independent reviewer checks the implementation against those same requirements before grading. Return code mismatches to the builder for bounded correction. Report an unresolved ambiguity separately rather than changing the promise to fit the code.

SCB grades both submissions against the original requirements. One trial is a whole problem, not a collection of independent checkpoints. If we later need to isolate the value of requirements review, repeat with raw checkpoints alone, holding code review fixed. Testing whether the combination outperforms *either* loop alone requires both single-loop comparisons.

## Before running

Require explicit budget approval, isolated workers, protected evidence storage and the [commissioning safeguards](commission-scb-lab.md#before-spending-compute). Before launching either arm, freeze the development/holdout split, problem and workflow revisions, model, trial count, score, minimum worthwhile gain, acceptable cost and time, limits on retries and human help, and treatment of incomplete runs. These settings are still open. Keep holdout inputs and results out of development.

Stop at the agreed bounds, on an incomplete implementation or if the grader returns no verdict. A valid grade with failed tests is evidence: continue to the next checkpoint. Preserve stop reasons and partial results. Unknown cost is not zero; missing grades are not test failures.

## Evidence and next action

Keep both run records, submissions, reviewer findings, corrections and checkpoint verdicts in the approved private trial store under the paired trial ID. Give the authorized analyst that ID. Link the frozen plan from a dated [notebook entry](../entries/) and report only aggregate measurements. Compare scores, regressions on previously working behavior, elapsed time, measured cost, correction rounds and human interventions side by side. Keep credentials and private traces out of shared evidence.

- Worthwhile gain within limits: repeat on fresh development problems before considering frozen holdout evaluation.
- No worthwhile gain or excessive cost: retain the simpler workflow for now and inspect where extra work went.
- Missing evidence, unresolved ambiguity or unmatched conditions: report the comparison as inconclusive and resolve the gap before retrying.

Use this pair to decide whether to repeat the comparison. Assess problem choice and mission outcomes with the people doing the work.
