# Can the next operator find the evidence without a worked example?

27 December 2026 · **Two fresh agents found the unresolved worker and distinguished a selected diagnostic from an unselected file.** Keep the [interruption procedure](../../software/scb-problem/fabro-grade/interruption.md) manual for now. This was an offline rehearsal, not commissioning.

## What changed since the walkthrough?

[Yesterday’s readers](2026-12-26-scb-manual-handoff.md) saw extracts and asked someone else to run the commands. Today an operator and an analyst each received a separate copy of the first synthetic trial directory, deployment instructions and an analysis CLI exported from `90f50c7`. Neither received the earlier answers. They ran the commands themselves. We supplied the CLI location, the relocated dump location, the meaning of inventory entries and the offline safety limits. We asked the operator for a resource decision before analysis.

We reused the two stopped trials. We turned the prior synthetic dump summaries into separate run, event and receipt files following the [disposal reader](../../software/available-assembly-lines/plain-doer/disposal.ts), with inventory observations separate. These were not raw provider dumps. We expected both readers to identify the exact worker needing reconciliation, withhold the unselected grade and distinguish missing charges and controller time from measured durations. Only after each gave an independent account did we provide the second trial for comparison.

## What distinguished the cases?

- **First trial:** The operator named the correct grading run and worker for escalation before analysis. The analyst independently identified the same scope. Two release events, one reporting a stop timeout, conflicted with a simple reading of terminal success. Both removal receipts and an inventory observation were missing. The second evaluation was present but unselected.
- **Second trial:** Both readers found one clean release for that grader, matching removal receipts and an explicit observation of worker absence. The second evaluation file was byte-identical to the first trial’s. This time the index selected it as a diagnostic: 6 of 19 tests passed, not a solve. Neither reader proposed repeating the work.

Both reported the selected normal grade of 1/11, the second implementation timeout and the unstarted third checkpoint. Both distinguished the first trial’s unknown total grading duration from the second trial’s 2,046 ms. Neither inferred a charge or total controller time. Each reader ran analysis twice per trial. The four reports for each trial matched byte for byte and input file hashes were unchanged.

A separate [usage regression](../../software/scb-analysis/tests/ac-7.feature) shows why “unstarted” matters. Independent review caught that removing an earlier result from the index made later durations look like complete totals. The reader now withholds the affected totals but retains known observations. All 14 accounting scenarios failed at `ac1d50d`, 13 passed at `49aecf9` and all passed at `90f50c7`.

## What to watch next

Neither reader reported trouble finding the records. They could not establish source continuity, native test inventory or quality from these fixtures. More instructions would not supply those missing observations. The two trials differed in several records, so this does not show which single artifact was indispensable.

At [commissioning](../experiments/commission-scb-lab.md#independent-handoff), record the operator’s decision before providing an explanation. For a wrong or uncertain decision, first ask: was the evidence captured, could the operator find it, and did they interpret it correctly? Those call for different repairs. We have not tested discovery in a live dump or setup from a clean checkout.

Retrace with the private 27 December direct handoff record: prediction, synthetic fixture builder, two sets of trial directories, before-and-after file checks, report pairs and separate agent responses. The accounting cases use the relocated v1 examples, not historical benchmark submissions.
