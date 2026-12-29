# Can the report distinguish a passing final snapshot from a passing file?

28 December 2026 · Proposed, offline only · [Phase 1 findings](../entries/2026-12-28-scb-final-code.md) · [Analysis AC-2, 3, 4 and 6](../../stories/read-one-scb-trial-for-comparison-a317e417-5226-47ae-bd6e-f257804c82ac.md)

A replacement must not discard a valid grade after a timeout or credit the final code with a result from somewhere else. Decide whether the retained evidence and proposed examples suffice for that judgment before giving them to a fresh builder. No experiment has run under this brief.

## First check: what may the analyst claim?

Use a historical single-attempt fixture, not the proposed retry policy: one synthetic problem, one planned checkpoint and a stopped run. The builder reported a matching timeout. A grader evaluated the retained snapshot for diagnosis. The index selects a valid verdict. The native report agrees on all 20 Core passes, test identities and categories. The archive and checksum match. In the baseline, the recorded submission, attempt and final retained tree agree. This is an offline reconstruction of evidence, not execution of the submitted code.

**Prediction:** the unchanged analyzer will distinguish the selected grade from the same unselected file, but a contradiction about the final attempt can leave the same passing counts and archive status. A specific, independently checked conflict reported by the analyzer for that last case would challenge the predicted gap. A reader finding the conflict in raw evidence would show the material may suffice even without an automated check.

| Change from the baseline, one row at a time | What the analyst should conclude | Mistake exposed |
|---|---|---|
| None | 20/20 for the recorded final code within the synthetic evidence. Keep the timeout and diagnostic purpose. | Treating every timeout as no score |
| Change only the indexed evaluation state to interrupted. Keep the path and bytes. | Retained file, no selected grade; correctness unknown. | Grading by file existence |
| Instead change only the grader measurement’s submitted attempt ID to a different ID. Keep the files and hashes. | Preserve recorded 20/20. Attribution to the final attempt is disputed. Do not compare as verified final code until reconciled. | Treating an archive match as evidence of attempt identity |
| Instead change one byte in the final attempt’s retained snapshot after capture. Leave the separately retained graded tree, digest and archive alone. | The recorded grade still describes the graded snapshot. Do not transfer it to changed bytes. Report the discrepancy. | Assuming the last visible files are the files tested |
| Instead change one outcome to failed in both native evidence and selected verdict, updating all dependent counts and exit codes. | Valid 19/20, not an interrupted evaluation. Keep the builder timeout. | Treating a failed test as absence of a verdict |

These are proposed **analyst** judgments. They do not require a new report field. Keep the attempt and snapshot checks distinct from archive verification and cross-checkpoint continuity. A matching digest supports consistency, not origin. A legacy package lacking the comparison material cannot demonstrate the stronger claim.

## Procedure and decision

1. Before running, agree the scope of “final”, acceptable evidence for attribution and compatibility obligations. Freeze the finished PR revision, evaluator and catalog pins, tool versions, fixtures, independent expected answers, permitted aids and observation budget. Fix a resource cap and get separate run authorization. Do not vary solve policy in this test.
2. In an isolated, credential-free environment use a relocated, read-only synthetic v1 package with pinned native evidence. Use one indexed attempt, two separate copies of the same single-file source tree (attempt snapshot and graded source), and a separate archive. Preserve file and directory modes across relocation. Check the fixture changes against a manifest prepared outside the analyzer. Run `scb analyze --run ./trial --output ./analysis` into a fresh destination per case. Require exit 0, unchanged inputs, no worker or scoring activity and a readable report. These are setup and safety checks, not evidence the interpretation is right.
3. Inspect the report separately from the reader. The baseline should have one diagnostic observation and no normal observations. Under the existing metric, expect zero strict solves out of one planned and a null percentage, not 0%. Record selected state, inventory, counts or reason, archive status, any explicit conflict, launcher outcome and stop reason. Compare the submitted attempt ID, relative path and tree digest against the independently identified final snapshot. Use the launcher’s snapshot relative to the indexed attempt directory, the submitted path relative to the run and the separately indexed graded source. Verify both trees against the recorded source digest, not the archive checksum. Compare baseline and changed-snapshot reports directly. If identical, the report alone cannot distinguish them. Withholding attribution on report-only evidence is then justified, not a reader error.
4. Test **package-assisted** interpretation, not report-only recall. Give each fresh reader one report, its complete relocated package including both trees, CLI help, read-only inspection tools and the same independent local tree-digest utility. Validate the utility before use against known single-file examples with different contents and modes, following [the independent digest calculation](../../software/scb-problem/cli/acceptance/ac-interrupted.steps.cjs) (lines 94–102). No answer key, fixture manifest, analyzer source, chat or prior interpretations. Ask: “What can you say about the final code? What happened to the run? What evidence supports that?” Record the first answer, decisive clue or gap and first help needed before revealing expectations. An agent rehearsal cannot establish human usability.
5. Before execution allocate a unique study ID in the factory’s private evidence store. Record the ID and authorized retrieval location in the private workstream journal. Under that ID retain the fixture recipe, manifest, revision and tool IDs, command, report, side-effect checks, first decisions and independent assessment. Report outcomes and deviations in a new dated notebook entry. Keep the private study identifier out of it. Stop on exposure, prohibited effects, ambiguous ground truth, exhausted budget or invalid setup. A missing observation is inconclusive, not a negative result.

If the valid case is withheld despite access to the full package and verified aids or an invalid attribution accepted, isolate the cause: missing evidence, a misleading report, a misunderstood instruction or an unsettled rule. Improve the relevant artifact and try an unseen contrast before claiming improvement. If all cases are distinguished, take only this slice to the next handoff review. Do not infer general sufficiency, human comprehension or policy for whole-problem credit.

## Retry policy checks

Separate design for [the proposed rule](../entries/2026-12-28-scb-final-code.md#when-a-builder-times-out). Do not run these as expectations against the existing single-attempt commissioning baseline. The analyzer reports history; only the controller dispatches work.

**Question:** can a reader verify that each retry started fresh? Predict that a changed second start alone can leave the current first-start continuity field matched; a field that already flags this specific retry discrepancy would challenge that prediction. Compare two synthetic histories with the same correct first start, final code, counts, archive and outcome. Only the second attempt’s starting tree contains an extra edit in the adverse case. Keep the first-start result matched in both. Independently compare **each** starting tree to the previous graded source, not the earlier attempt’s output. Require the adverse case to be withheld from a fresh-retry claim, not stripped of recorded test counts. Missing start evidence is inconclusive. If the package permits reconstruction but the report misleads, improve the report or instructions; if the evidence is absent, fix capture first.

For later controlled acceptance tests, use a synthetic three-checkpoint plan with enough time and confirmed cleanup unless specified. Observe the launcher and grader events, effective time windows and retained evidence independently of the final report. Check what the fresh builder can actually access, including conversation context. No live workers. A simulated fresh request alone cannot demonstrate provider isolation.

| At checkpoint two | Required observations under the proposal |
|---|---|
| Timeout, timeout, completed with a normal 0/2 | Three distinct attempts. Each starts from checkpoint one’s graded tree, with neither prior attempt’s unique edits. No interim grade. Grade attempt three once. Start checkpoint three from that graded source despite 0/2. |
| First attempt completes with 0/2 | Same progression. Only one implementation and one grade at checkpoint two. |
| First attempt returns a valid matching `failed` result. Safe usable snapshot, cleanup confirmed, time and attempts left, diagnosis permitted. | Preserve the failure reason. No implementation retry. Grade that snapshot once for diagnosis under evaluation AC-6. Even a pass gives no normal solve. No checkpoint three. |
| Same first attempt, changing only the reported outcome to `timed_out` with a consistent reason. | Launch a fresh second implementation from checkpoint one’s graded tree. Do not grade the first snapshot. Check this decision before the second attempt returns. |
| Three confirmed timeouts and a usable last snapshot | One diagnostic on attempt three. Even 20/20 gives no normal solve. No fourth attempt or checkpoint three. |
| Same, but the last snapshot is absent and an earlier one exists | No grade. Preserve all three attempts and the reason. |
| Controller deadline without a matching launcher result, or unconfirmed cleanup | Record the operational stop. No automatic retry or further dispatch. Do not turn a missing result into a builder timeout. |
| Completed implementation but grading times out without a verdict | No new implementation, no invented grade and no progression. |

Check the original-input case at checkpoint one as well. Distinguish a fresh cap from a pooled one: with ample run time, a 30-minute implementation timeout followed by 20 minutes of successful work is within the second attempt’s limit. Expect 50 minutes of builder work in this synthetic example, not 20 or 30. Use controlled clocks and check limits at dispatch, not just the final sum. Repeat with only overhead and cleanup remaining: no new attempt. Never reset the run clock. Keep previous charges and durations, and preserve missing values as unknown.

Before any such exercise, agree the revised story, freeze controller and analyzer revisions separately, and apply the authorization, isolation, independent expectations, retention and stop rules above. Compare the controlled history against the agreed rule, not a vote among readers. A wrong dispatch or reset blocks using that candidate. Incomplete observation cannot validate the behavior.

## Separate regression checks to preserve

These are evaluation designs for the later frozen-code rewrite, **not** additional variables in the reader exercise. Use [Cucumber examples](../../software/acceptance_test_spec.md) that expose the differentiating facts. Compare old and candidate checks on the same unchanged reference and one deliberately wrong version at a time. Require the valid neighbor to pass and the wrong version to fail on the intended observable, not on setup. A previously detected error must remain detectable.

| AC | Put these facts in the example | Check in the externally produced report |
|---|---|---|
| 4 | Pinned normal grade: two collected IDs and three executions because one ID contains a space. Change that third outcome from fail to pass. | Reconcile both inventories. 2/3 becomes 3/3 and one strict solve. An unexplained collection count still withholds correctness. |
| 5 | Three compatible normal erosion values: 0.25, 0.50, 0.75. Then mislink the first measurement to checkpoint two. | Mean 0.50 from three, then 0.625 from two. Preserve independent counts. |
| 7 | Builder attempts take 100 and 200 ms, stage 900. Grader attempts take 30 and 40 ms, stage 200. | Checkpoint attempt totals are 300 and 70 ms, not stage durations. |
| 7 | Retry requests medium effort but records high. Another attempt has no observed effort. | Preserve both recorded values and leave the missing observation unknown. |
| 7 | Record the ordered builder attempt IDs and durations above. | Assert 100 then 200 by identity. The same total with reversed durations is wrong. |
| 7 | 70 ms known grading plus a diagnostic attempt whose time is missing. Then supply an explicit zero for that attempt. | Keep 70 at the first checkpoint. Run grading time is unknown, then 70 ms. |

Retain the other ACs and existing regression distinctions. Fix the final base and review the combined design independently before running it. These checks are not a completeness claim.
