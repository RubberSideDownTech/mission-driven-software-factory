# One requirement changed two decisions’ review outcomes

2026-12-22 · [Iteration plan](../experiments/decision-contract-loop.md) · [Prior calibration failure](2026-12-22-one-decision-handoff.md)

**Use this for a supervised handoff, not automatic approval.** On two private decision-record examples, a change to one requirement changed what the reviewer accepted. A doer corrected each actual finding and a fresh reviewer accepted both repairs. The examples were used during tuning. This is a working demonstration, not a reliability estimate.

## What changed the result?

The earlier R5 explicitly made the downside optional. The later R5 said:

> Explain the gain of the decision itself in plain language. Explain its material cost or risk as well. Use the supplied facts about the choice; a limitation of an illustrative example is not a trade-off of the decision.

Both roles used the same numbered contract. Supporting facts could substantiate a claim without requiring every fact to appear. The [existing handoff rules](../../decisions/0002-validate-artifacts-at-handoff.md) governed corrections. Advice was not a reason to reject. The trial assessed the document and supplied evidence, not integration authority or history.

| Attempt | Observation | Response |
| --- | --- | --- |
| 1 | Both DR-0003 controls failed on the missing glossary link for guardrails. | Link the term in both private copies. |
| 2 | DR-0003 completed the loop. DR-0010 was rejected even under the gain-only rule because the reviewer expected both sides of a trade-off. | Explicitly make the downside optional in the earlier rule. |
| 3 | DR-0010 calibrated. The unchanged intact DR-0003 control now failed on another glossary link after passing in attempt 2. | Link the first use of factory in the test copies. This variability remains a warning. |
| 4 | DR-0010 completed the loop. For DR-0003 the reviewer cited R5 but asked for a limitation of the grading illustration instead of the downside of the choice. | Withhold that finding from the doer. Specify the subject of R5 in both versions. |
| 5 | All four controls passed. Both deficient copies failed for the intended reason under the later rule. | Send each actual finding for one repair, then reassess independently. |

## Inspect the corrections

- [DR-0003](../../decisions/0003-try-the-simplest-thing-that-could-work.md): early learning may mean discarding the initial implementation. The repair restored that risk without changing the grading example.
- [DR-0010](../../decisions/0010-define-abstractions-by-what-their-users-rely-on.md): a smaller interface still requires mapping work and can hide useful capabilities. The repair restored those consequences without broadening the interface.

In both cases the text before Consequences was unchanged by the repair. Three additional probes on DR-0003 distinguished **optional advice** (a diagram preference did not block a pass), **missing evidence** (withheld references prevented assessment) and **a specification gap** (elapsed time and operator time yielded different answers; the reviewer asked which governed). Neither incomplete assessment triggered a rewrite.

## Reuse the handoff

1. Freeze one candidate, the governing contract and the supporting facts. Give both roles identical requirements and evidence, distinguishing required inputs from preferences.
2. Check the reason before forwarding a rejection. Which requirement, which passage or omission and what minimum correction? A matching rule number alone was insufficient in attempt 4.
3. Send only demonstrated violations for repair. Give a fresh reviewer the revision, unchanged contract and evidence, not the earlier verdict. Check that the intended behavior survived the repair.

Try the next **unseen** decision under supervision. If a repeated control changes verdict, preserve both results and investigate before extending automation. Keep the existing live review path: the pilot did not test Jev, the additional decision-fit rules or a migration of other specs.

## Evidence and limits

For reproduction, use the evidence identifier in the [iteration plan](../experiments/decision-contract-loop.md), revision v5. Compare the earlier and later R5, then inspect the two repair diffs. We verified that both roles received the same contract and evidence, the repair request carried the actual finding and the fresh reviewer received the doer’s output.

The starting records and companions came from b6a66d7. We used fresh tool-free openai-codex/gpt-6.2-sol contexts at medium reasoning. Across five attempts: 40 calls, about 323 seconds of summed call time with overlap, 306,936 reported input and 8,970 output tokens. Dollar cost is unknown. The final attempt used 13 calls. The earlier stopped trial is excluded. These were related development attempts, not independent repetitions; neither the model nor the format was compared against an alternative here.
