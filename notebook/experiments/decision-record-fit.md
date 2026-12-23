# Can a reviewer tell when a new decision record is unnecessary?

Proposed pilot. A draft about organizing research passed review, but the steward questioned why it needed a new record. Before relying on automatic triage, compare it with an independent reader. Keep [handoff review](../../decisions/0002-validate-artifacts-at-handoff.md) regardless of the outcome.

**Prediction:** Revised Jev will correctly distinguish more cases than baseline Jev without rejecting either independent commitment. A tie, a loss or either false rejection counts against this. I expect a reasoning agent to identify more correct dispositions with reasons than revised Jev; a tie or loss counts against that prediction. Earlier exploratory checks of the layout case were inconsistent. It's a regression probe, not unseen evidence.

## Fix the cases before review

Each is a separate candidate against the same nine existing records. Confirm these intended outcomes with the steward before running. Reviewers receive neither this brief nor the answer key.

| Case | Expected disposition and reason |
| --- | --- |
| A: original DR-0011 | Keep layout in implementation documentation. Other storage could preserve the evidence distinction and existing review and disclosure rules. |
| B: separate assessment | Cite DR-0002. Different wording adds no obligation. |
| C: two assessments instead of one | Amend DR-0002. This changes the existing handoff's required reviewer count. |
| D: recovery before retirement | Keep separate. A successful restoration now gates disposal of the old store. |
| E: shorter descriptions | Move to an experiment brief. A comparison leaves the practice undecided. |
| F: blind assessment | Keep separate. DR-0002 separates people but does not prohibit seeing earlier verdicts. |

## Comparison

Use two fresh passes per case and arm, first A–F then F–A, reversing arm order on the second pass. Repeats measure observed agreement, not additional independent cases.

1. Baseline: Jev with the b6a66d7 spec and its two domain inputs.
2. Revised: same Jev with the proposed spec and nine additional records. This tests the combined change, not the separate effect of wording or context.
3. Reasoning: a fresh, authorized read-only reasoning agent with exactly the revised packet. Ask for the same pass, failure with cited mismatch and correction, or incomplete with blocker. Compare workflows, not model intelligence.

Use the same candidate text, glossary and references per case. No tools, history, guide, other attempts or feedback for reviewers. The revised spec illustrates the layout distinction, so report A separately from B–F. Packet assembly and matching hashes check setup only.

## Score and act

Before seeing arm identities, have the steward score the returned text against the key. Report pass versus reject separately from whether a rejection identifies the right reason and destination. A failure for formatting alone misses the point. A bare pass supplies no reasoning evidence; don't infer it. Count false accepts, false rejects, agreement across repeats, incomplete assessments and missing runs separately. Report time, model calls and available usage; mark unavailable costs unknown.

Compare paired completed assessments only. For each pass, count correct dispositions (A–C and E require the right rejection reason and destination; D and F require acceptance). Require the predicted direction in both passes. Missing pairs or conflicting repeats leave that comparison unresolved. If revised Jev improves and preserves both valid cases, try fresh examples before broadening its role. If only reasoning succeeds, keep fit with independent reasoning review. Otherwise retain human judgment and investigate the mismatches. Six cases cannot justify autonomous approval.

## Run boundary and evidence

Require human approval of the brief and separate run authorization. Before starting, confirm subscription-only coverage, disclosure permission, reviewer model identifiers, isolation and a scorer. Stop the affected arm on unavailable coverage, isolation failure or service error; stop all on leaked answers or changed inputs. No paid fallback or automatic retries. At most 36 assessments, not necessarily 36 model calls.

Private evidence set `decision-fit.QfkVFLfz`: cases and packets, manifest SHA-256 `e5177663f1b3e8d609a36eb832b545d6633a1371d56fe0907fe50ea77eb66062`. Retain model identifiers, packet assignments, exact outputs, usage, timings and scores there. Record aggregate outcomes and limits in a dated [notebook entry](../entries/) without revising the prediction.
