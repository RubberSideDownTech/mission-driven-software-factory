# The other checkpoint was always 11 ms

28 December 2026 · [SCB time study design and prior predictions](../experiments/scb-time-layers.md) · [Earlier comparison](2026-12-28-scb-analysis-discrimination.md)

Could more layers of characterization tests pin down the current analyzer before trying to replace it? We tested one slice: the time attributed to retained implementation attempts. We did not change the controller, generate a replacement or use live trials.

## What each layer noticed

We compared 11 deliberately wrong versions on the same checks. Each row below counts distinct versions rejected by that group alone. The last column counts only detections not already made by rows above it.

| Group | CLI calls per build | Rejected on its own | Additional detections in this order |
| --- | ---: | ---: | --- |
| Previous 114 scenarios | 114 | 4 | Reverse durations, sort by ID, keep only two attempts, add a partial sum |
| One example: 0, 7, 7 ms | 1 | 3 | Count equal durations only once |
| All ordered combinations of 0, 7 and unknown over one to three attempts | 39 | 4 | None |
| Compare reports before and after a single change | 6 | 4 | Substitute controller time for the run total, lose whole seconds |
| Omitted, negative, text and numeric duration | 4 | 5 | Clamp a negative to zero, accept numeric text, lose independent input tokens |
| Follow-up: zero across the run | 1 | 1 | Hide a measured run total of zero |

The single example and the grid both rejected the truncation, reversal and equal-duration errors. The grid also caught partial sums. The earlier checks had already caught partial sums through **grading** time, and truncation because ignoring the third entry hid a repeated identity. Those detections did not show that three legitimate implementation attempts were added correctly. Some errors affected both roles.

The pairs also caught sorting and reversal; the damaged-record group also caught reversal and partial sums. Nobody had to choose which layer ran first: all groups saw the same builds. Putting the grid before the single example would give the grid credit for equal durations instead.

## What changed our thinking

The grid did what we predicted but added no detection beyond the earlier checks and the one extra example. It did give a shorter explanation: two distinct 7 ms attempts must total 14 ms, not 7. The grid was exhaustive only within its small domain. Changing 991 ms to 1011 ms exposed a report that lost a whole second. No combination of those tiny grid values even approached this boundary.

As predicted, a version hiding a zero **run** total passed the original groups. Even when every first-checkpoint attempt measured zero, checkpoint two contributed 11 ms. We took the grid case with one measured zero and changed just the second checkpoint's duration to zero. Both started checkpoints and the run should now show zero. The wrong version showed an unknown run total. This follow-up took the combined detections from 10 to 11. It was planned, not an independent discovery.

## A separate challenge after the comparison

We had compared checkpoint two’s total, not its displayed attempt. A further version copied the first implementation duration at checkpoint one into checkpoint two’s first attempt row **after** calculating the totals. It passed all 126 scenarios. We added the second attempt record’s identity and time to the paired observations and checked it directly in the grid and zero-run example. The wrong version now failed five scenarios. For instance, increasing A from 991 to 1011 ms also changed checkpoint two’s display from 991 to 1011 ms when its own record still said 11 ms.

This case came from review, not the original prediction. It is outside the table. The revised observations did not change which of the original 11 versions each group rejected. The grid’s extra assertion and two paired changes exposed the new error without more CLI calls per build.

## How to check

The reference at `bfdc5601e8768daa65a37ae01a0afea134357452` and a control reversing the operands of numeric addition passed all 126 final scenarios (114 earlier plus 12 new, 165 CLI calls per build across two batches). All builds passed the component type check and 18 internal tests. We inspected report assertion failures, not just exit codes. We used Bun 1.4.5, Node 26.15.1, Cucumber.js 13.3.0 and an isolated real CLI with synthetic retained packages. Each variant changed one file in an export. The earlier suite was the 114-scenario Phase 2 candidate, not the [108-scenario baseline](2026-12-28-scb-analysis-baseline.md#how-to-check-the-baseline). Neither the Phase 2 changes nor the additional timing cases are in the linked [original usage tests](../../software/scb-analysis/tests/ac-7.feature).

The private SCB Phase 3 study for this date holds the prediction, patch set, harness, manifests and outputs. To audit the result, match each variant across the original and revised batches. Compare failed assertions by group before and after adding the zero case, then before and after checking the second display. The logs are not full reports. Exact replay requires the private fixtures and patches.

These are chosen faults, including a reused reversal control, not a blind estimate of what a new builder would get wrong. The damaged-record cases describe existing behavior, not a decision about accepting new formats. Before deciding to keep or prune the grid, try an independent set of mistakes. Compare the smaller suite with and without the grid, looking for a meaningful miss as well as false alarms on legitimate alternatives. For the next generator, vary what happens across checkpoints, not just within one.
