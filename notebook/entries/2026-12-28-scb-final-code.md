# The last code passed. What did the run solve?

28 December 2026 · Phase 1 · [Analysis baseline](2026-12-28-scb-analysis-baseline.md) · [Proposed analysis story](../../stories/read-one-scb-trial-for-comparison-a317e417-5226-47ae-bd6e-f257804c82ac.md) · [Proposed evaluation](../experiments/scb-final-code.md)

**Judge the final code by its test results. Record the timeout separately.** This preserves a valid test result without deciding whether the checkpoint earned solve credit. The [subsequent proposal](#when-a-builder-times-out) separates a recorded test result from a completed implementation.

## One report, two answers

We expected the disagreement to be about losing passing tests. The [interruption example](../../software/scb-analysis/tests/ac-6.feature) and [its assertions](../../software/scb-analysis/tests/ac-6.steps.cjs) (lines 218–255, 299–309) show a different problem:

| Checkpoint | Recorded evidence | Strict solve credit today |
|---|---|---|
| 1 | Normal grade with failing tests | None |
| 2 | Builder timed out. Its selected diagnostic grade passed 19/19. | None |
| 3 | Never attempted. No grade. | None |

**19/19** describes the second graded snapshot. **0/3** describes full passes from normal grades over the plan. It does not mean the last code passed zero tests. The run stopped. Neither result establishes that the code meets checkpoint 3’s requirements.

This is a reading of the example and code at `bfdc5601e8768daa65a37ae01a0afea134357452`, not a fresh execution or evidence that the fixture tested real code. [The summary](../../software/scb-analysis/correctness.ts) (117–149) filters on grading purpose, not timeout status. With no usable normal grade, the percentage is null, not zero. The diagnostic-only control in [the unit tests](../../software/scb-analysis/tests/correctness.spec.ts) (72–94) protects that distinction. The [earlier handoff](2026-12-27-scb-handoff.md) used 6/19: even if diagnostic grades were eligible, a partial pass would not be a strict solve. It could not settle this question.

## What must survive replacement?

Candidate behavior for the analyst deciding what can be compared after disposal. These are reconstructed promises and proposed checks, not approved changes. AC numbers refer to the analysis story. [CLI guidance](../../software/scb-analysis/help.ts), [report assembly](../../software/scb-analysis/report.ts) and [acceptance examples](../../software/scb-analysis/tests/) supply the current details.

| AC | What the analyst can rely on in the proposed contract | A distinction the evaluation must preserve |
|---|---|---|
| 1, 2, 8 | Help without side effects. Analyze a relocated v1 package offline, in plan order, without changing it, regrading or starting workers. Write one report outside it. | A readable stopped run with gaps succeeds. An unreadable index fails. Missing arguments, aliases into the input and occupied output must not destroy evidence. |
| 2, 6 | Follow the index. Distinguish valid, interrupted, unattempted and missing results. Keep the recorded stop reason and available evidence. | Identical evaluation bytes can be selected or merely retained. A controller deadline without a matching launcher result is not a reported builder timeout. |
| 3 | Separate the recorded grade, archive integrity and source continuity. Withhold unverified submissions from comparison without erasing counts. | An intact archive cannot excuse a changed first starting tree. A matching retry cannot repair that handoff. Supplied assets cannot establish it. |
| 4 | Show passed and total tests: all (strict), excluding Regression (isolated), and Core only. Keep coverage, solved checkpoints and whole problems distinct. | One Core pass and one Regression failure give 1/2 strict but 1/1 isolated and core. An empty metric is not a solve. An unchecked legacy aggregate is not a reconciled inventory. |
| 5 | Give each quality measure its scope, units, scorer, contributors and mean. Keep compatible observations, not substitutes. | A degraded AST-Grep scan removes its value and verbosity, not independently usable erosion and clone values. A measured zero still contributes. |
| 7 | Count each attempt once by checkpoint and role. Preserve requested versus observed settings, billing basis and incomplete totals. | A retry counts; an inspection copy does not. Unknown time is not zero. A recorded subscription zero is not a comparable API charge. |

### What does “final” identify?

For this review, distinguish the last code produced, the last code graded and the code for the last planned checkpoint. They need not coincide. A completed grade for an earlier snapshot tells us about that snapshot only.

There is already protection at capture. The [isolated grader handoff](../../software/scb-problem/cli/isolated-grade.ts) (157–181) records the submitted attempt, path and source digest when measurement context is supplied, and checks the submitted and retained trees. The [controller](../../software/scb-problem/cli/run.ts) (240–300) can retain a diagnostic grade and still stop. A [controlled check](../../software/scb-problem/cli/acceptance/ac-interrupted.steps.cjs) (126–142) expects a changed submission during grading to prevent selection.

After relocation the [archive check](../../software/scb-analysis/submission.ts) compares archive bytes with their checksum. The [continuity check](../../software/scb-analysis/report.ts) (214–251) compares the previous graded tree with the next first start. Neither independently ties the final attempt’s snapshot to its grade. The report exposes measurement data, but its correctness calculation does not compare the submitted attempt and source digest with that snapshot. This is a limit on what an analyst can infer, not evidence of an actual wrong submission.

## When a builder times out

**28 December follow-up.** Our initial proposal counted an attributable diagnostic pass toward a local whole-problem solve. A counterexample changed our thinking: a failing test on unfinished code cannot tell us whether the builder would have addressed it before declaring completion. Apply the same eligibility rule to passing and failing snapshots. The proposed retry policy makes the terminal grade diagnostic only. Keep its test counts; do not promote it to normal solve credit.

For example, if the first of two planned checkpoints passes normally and all attempts at the second time out, a final diagnostic 20/20 still leaves **1/2 normal strict solves**, the problem not solved and the run stopped. If the third attempt instead completes and earns a normal 20/20, that gives **2/2** and a solved problem. Earlier timeouts remain visible in either case.

### Proposal for future checkpoint runs

- **At most three implementation attempts per checkpoint**, including the original. Only a valid matching implementation timeout qualifies for a fresh attempt. Record a new attempt ID, fresh context and the same task and assets. Restore the exact preceding checkpoint’s graded source, even when its tests failed. For checkpoint one use the original starting inputs. Do not carry partial edits, messages or grading feedback into a retry.
- **The implementation limit applies per attempt.** Thirty minutes means up to thirty minutes of builder time on each attempt, not a shared thirty-minute pool. Never reset the overall run deadline. Retain the existing separate overhead, cleanup and grading constraints. Shorten or refuse work as the remaining hard budget requires. Missing an elapsed-time target is not a timeout.
- **Stop retrying on completion.** Grade the completed snapshot normally once. A valid verdict, including 0/2, permits progression from that graded tree if another checkpoint remains and controls permit. No retry to improve a score. An interrupted grade is not an implementation timeout.
- **At terminal timeout**, grade only the final attempt’s snapshot, once for diagnosis if safe, available and within budget. Otherwise record why not. No fallback to earlier files, no fourth attempt and no later checkpoint. Infrastructure failures, missing or mismatched launcher results and unconfirmed disposal are not retry permission. Respect safety stops even if attempts remain.
- **Count all work, not just the last attempt.** Retain ordered outcomes, actual times, usage, charges and explicit gaps. Distinguish first-attempt completion from eventual completion. A report about a historical single-attempt run must not invent retries.

### What must change before implementation

The [Fabro task packet](../../stories/run-scb-through-fabro-5e67344e-74b3-4d7a-941e-dd25882b849e.md#task-packet) explicitly prohibits automatic retries. [Evaluation AC-5, 6, 8 and 13](../../stories/evaluate-one-scb-problem-with-fabro-a78ab8d1-935f-4157-8f1a-e9b2b096e3e4.md#ac-5) allow for permitted retries in the failure account but also specify stop conditions. [Limits AC-1](../../stories/set-scb-experiment-limits-c9cb5a9b-2ac2-4f0a-a4d2-e8f75a9c293d.md#ac-1) and [CLI guidance](../../software/scb-problem/cli/main.ts) (259–297) describe the doer limit per checkpoint. The current [controller](../../software/scb-problem/cli/run.ts) (166–300) launches one implementation per checkpoint and can grade a timeout immediately.

Keep that commissioning baseline unchanged. Reconcile the stories and guidance in a separately agreed revision before implementing retries. Record which rule governed each run. Compare like policies, not an unlabelled mixture. The new direction changes neither standalone commands nor permission to run.

The analyzer already [counts multiple attempts](../../software/scb-analysis/usage.ts), but its [continuity check](../../software/scb-analysis/report.ts) (269–295) receives only the first one. A correct first start and contaminated retry can therefore share a “matched” handoff. Keep that first-start check and verify **every** retry separately. Starting files alone cannot establish a fresh conversation. See the [proposed checks](../experiments/scb-final-code.md#retry-policy-checks).

Before replacement, identify consumers and agree compatible fields and units. One known [commissioning check](../../software/scb-problem/fabro-grade/commission.steps.cjs) (88–114) reads normal coverage, counts, quality and evidence links, and compares repeat outputs byte for byte. That is not proof all consumers require the old formatting. Freeze the reference revision again if the controller changes. No policy change, test rewrite, live commissioning or regeneration follows from this note.
