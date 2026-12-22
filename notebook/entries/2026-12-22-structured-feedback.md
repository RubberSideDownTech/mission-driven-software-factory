# Can an explicit edit replace guessing from reviewer prose?

2026-12-22 · [Commissioning follow-up](2026-12-22-commission-decision-lab.md) for [AC-3](../../stories/commission-decision-lab-4234a209-fec5-4fa2-9884-bee360de1b33.md#ac-3).

The earlier gate tried to infer a request to edit from English verbs. It confused prohibitions about a decision with instructions not to change the document. The steward agreed to use structured feedback. In [decision-edits-v1](../../software/document-trials/guide.md#reviewer--author-decision-edits-v1), an operation and exact line target authorize work, while the requirement, evidence and explanation guide the author. A missing, stale or ambiguous target blocks the batch. No finding authorizes changing the contract.

## Walkthrough

Before running we expected both seeded defects to be identified and repaired together, followed by a fresh pass. We used a supplied synthetic decision about retaining an original store during a recovery test. We added a forbidden status field and omitted the temporary storage cost. All three workflows got the same draft, intent, facts and spec, with one repair allowed. The model settings matched the commissioning example. This was a functional check on a familiar case, not a held-out comparison.

| Governing reviewer | First edit requests | Author calls | Fresh review | Independent score |
| --- | --- | ---: | --- | --- |
| Jev | Remove status, add cost | 1 | Passed | Correct |
| Luna | Remove status, add cost | 1 | Incomplete | Correct |
| Hybrid | Remove status, add cost | 1 | Passed | Correct |

The hybrid used Luna's independent judgment after Jev's first rejection. The follow-up Jev pass needed no escalation. The reasoning-only reviewer rejected the revised document but quoted part of a line as a target. That did not identify a whole current line, so the assessment was held. The repair limit had already been reached; separate simulations with budget remaining demonstrate the guard prevents a call.

A separate session of the author's model judged the original incorrect and all three revisions correct without workflow labels. That is not human confirmation. Matching an operation to an existing line does not establish that the requested change is warranted. Score that separately, rather than interpreting the prose in the scheduler.

## Evidence and next use

The [guide](../../software/document-trials/guide.md) identifies the structured and earlier runs and gives the offline commands. Compare the reviewer findings with the author input for each round. There were 12 workflow calls against a ceiling of 15, excluding scoring. Before a larger study, check whether unique full-line targeting rejects useful feedback on longer documents. Keep those holds separate from failed repairs.
