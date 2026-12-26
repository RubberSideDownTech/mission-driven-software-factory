# What can the analyst still see after a controller stops?

26 December 2026 · Controlled SCB handoff checks, not a live recovery.

The [timing checks](2026-12-26-scb-time.md) left a plan after interruption. I expected the plan alone would not let an analyst find the supplied task and identify what was running. At `041e4a0`, killing the controller while it waited for the launcher left no common attempt record or checkpoint measurement. During diagnostic grading there could already be result files without a measurement linking the grading attempt to the submitted tree.

## Stop at different points

We interrupted a local controller during input preparation, while awaiting a line result and while awaiting a diagnostic grade. Two further controls changed the task during implementation or the submitted snapshot during grading. No submission ran. In the interruption cases we moved the trial, analyzed it twice in fresh destinations and checked the records as well as equality. Two identical reports can agree on an omission.

The first repair passed the original four controls. Review exposed an earlier interruption window and a weak assertion: refusing a changed task still left the replacement as the only resolved copy. We added the preparation case and inspected the resolved statement after rejection. Replaying the **same five final examples** gave:

| Software | Passed | What was still wrong |
|---|---:|---|
| `041e4a0` | 0/5 | Missing links, premature attempt indexing and undetected changes |
| `732126b` | 3/5 | Advertised an attempt during preparation; lost the resolved task after replacement |
| `05974de` | 5/5 | Neither defect reproduced |

To retrace, use the [local prerequisites and private pinned catalog](../../software/scb-problem/fixtures/testing.md#external-catalog-controlled-launchers). For the comparison we exported each revision’s `software/` tree, used the same installed dependencies and copied only the [feature](../../software/scb-problem/cli/acceptance/ac-interrupted.feature) and [steps](../../software/scb-problem/cli/acceptance/ac-interrupted.steps.cjs) from `05974de` over each export. Run from the checkout root with the documented PATH and catalog variables:

```sh
(cd software/scb-problem/cli && cucumber-js --require 'acceptance/ac-*.steps.cjs' acceptance/ac-interrupted.feature)
```

An indexed attempt now has a separately retained copy of the supplied inputs. An interruption before it is indexed can leave preparation files, not evidence of dispatch. A pending grade identifies the line attempt and submitted tree digest. That digest is a comparison point, not proof of provenance. A missing observation stays unknown. Neither files in a grader directory nor a controller exit establish a verdict or worker disposal.

## A successful release event can still report a problem

In the [paired investigation](2026-12-26-scb-regrade.md) one worker had two release events. Both reported success for the same worker; only the first reported a stop problem. Ordinary validation correctly rejected the duplicate. We already had to confirm removal separately. That historical exception did not demonstrate what a single problematic event would do.

In a synthetic dump with just one matching release, a stop problem **did** pass the pre-removal check at `05974de`. At `29c665e` the same check refused it for both doer and grader. It still accepted a single clean release and refused duplicates. See the [AC-3 regression](../../software/scb-problem/fabro-grade/fabro.spec.ts) (`cd software/scb-problem/fabro-grade && bun test fabro.spec.ts`). This tests the decision before removal, not whether the provider removed a worker.

Keep the original interruption record. Before live commissioning, agree how an operator can resolve conflicting evidence and verify a complete archived grade without repeating it. A missing result is a different decision. Neither case grants permission to start another worker.
