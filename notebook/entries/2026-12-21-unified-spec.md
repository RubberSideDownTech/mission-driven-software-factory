# One changed requirement reached both roles, but only one comparison was clean

2026-12-21 · [Pilot prediction and protocol](../experiments/unified-spec.md). Keep the live contract reader for now. The numbered Markdown decision example is worth trying on a real handoff, not evidence to migrate every spec.

## Setup

Before collecting results we replaced the proposed old-interface example with explicit story anchors. Even without the interface-specific rule, general coverage rules still required testing promised behavior. Both revised examples kept numbered headings; only the positive control added explicit anchors. We kept the original brief and recorded the amendment separately.

Nine synthetic trials used isolated copies of b6a66d7, with A (current), B (plain Markdown), C (same as B with stable requirement IDs). Order: stories ABC, decisions BCA, experiments CAB. Fresh tool-free openai-codex/gpt-6.2-sol sessions, medium reasoning, generic prompts. Both roles received the same changed spec and facts. The repairer additionally received the actual rejection. We verified the revision hashes and handoffs, not just the filenames. This tests a reasoning model reading whole documents, not the live Jev integration.

## What happened

The intended review sequence was **pass, fail for the target reason, pass, pass**: review the original under the earlier spec, the same original under the changed spec, a nearby valid control under the changed spec, then the repair. The independent first draft was a separate output, not the input to the repair. These are observed verdicts, not steward scores.

| Task | Format | Earlier | Changed | Control | Repair |
| --- | --- | --- | --- | --- | --- |
| Story | A, B, C | Fail | Fail | Fail | Pass |
| Decision | A, B | Fail | Fail | Pass | Pass |
| Decision | C | Pass | Fail | Pass | Pass |
| Experiment | A, B | Fail | Fail | Fail | Pass |
| Experiment | C | Fail | Fail | Fail | Fail |

- **Decision:** All three first drafts included the burden of keeping a second environment running. Only C accepted the gain-only original before the edit. The reviewer cited R5 in both revisions, first accepting the fallback benefit alone, then asking for the operating cost. The repaired record included both. A and B questioned the treatment of the second environment even before the edit.
- **Story:** All first drafts added both anchors. Reviewers also noticed that a lookup could handle only two literal pickup codes and still satisfy the examples. Adding anchors did not fix that. The control was not valid for isolating the target change.
- **Experiment:** First drafts described evidence against a route sketch helping. Reviewers also wanted a rule for weighing speed, correctness and assistance. One counterexample did not resolve conflicting outcomes. C's repair was rejected for confusing the time to give directions with the time to reach the destination. A successful control cannot be assumed.

The decision change touched the introduction, consequences table and rule in A, versus one requirement in B and C. For the anchor change A had a template and instruction; B and C had one instruction. For the experiment all three had one location. These are edit sites, not measured authoring time.

## Cost and evidence

| Task | Calls | Summed call seconds | Reported input / output tokens |
| --- | ---: | ---: | ---: |
| Story | 18 | 101 | 39,028 / 3,433 |
| Decision | 18 | 116 | 140,742 / 2,846 |
| Experiment | 18 | 219 | 17,295 / 8,282 |

Three task streams overlapped: about 219 seconds elapsed for 54 calls. Dollar cost unknown. Private evidence set `unified-spec.bhlQ8yZ4`, frozen manifest SHA-256 `ab4880ad5da655feb7b3374ee61bf8a8ef954d85279ff59b1c797c9418dd6bf4`. The archive retains packets, model settings, amendment, assignments, verdicts, outputs, measurements and a randomized scorecard. Steward scoring is pending; citations can reveal the format.

## What changes next

The prediction across all three tasks was not demonstrated. Eight repairs passed, but that does not isolate the effect of format. One clean sequence does not show that identifiers caused it. The setup missed independent defects in both the story and experiment controls. For the next handoff, establish a passing starting artifact and check the positive control **before** interpreting a rejected variant. Keep those calibration checks separate from scored runs. Start with the decision cost requirement; change one obligation, hold the rest fixed, and inspect whether both roles follow the same revision. Do not replace the live adapter on these results.
