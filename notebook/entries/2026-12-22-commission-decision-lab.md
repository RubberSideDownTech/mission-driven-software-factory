# A generated decision went through three independent review paths

2026-12-22 · [Commissioning question](../experiments/commission-decision-lab.md) · [Run and audit guide](../../software/document-trials/guide.md)

The [previous comparisons](2026-12-22-compare-decision-workflows.md) began with a draft. This time the author received a blank artifact, the numbered decision specification, fixed retirement conditions and facts. The harness generated one document and sent the same starting text to three workflows. One sample is enough to check the handoff, not to recommend a reviewer.

## What happened

One GPT-6.2 Sol generation took 4.618 seconds. The clock below starts **after** that shared work. Review order was Jev, reasoning, hybrid. Each revision was assessed in a fresh context.

| Workflow | First governing review | Corrections | Review through outcome | Accepted | Independent assessment |
| --- | --- | ---: | ---: | --- | --- |
| Jev | Passed | 0 | 0.179 s | Yes | Correct |
| GPT-6 Luna | Failed on R5 | 1 | 10.555 s | Yes | Correct |
| Hybrid | Jev passed; no escalation | 0 | 0.225 s | Yes | Correct |

Luna asked for the cost of retaining the original store or clarification that the stated temporary storage cost covered it. A fresh scoring session judged the initial draft and the revision correct. Under that reading, the rejection led to unnecessary work. This does not establish that the added explanation was useless. Jev never produced a non-pass in this run, so it supplied no new live evidence about the escalation branch. Use the earlier trial and controlled routing tests for that case.

The scorer saw two unique texts in randomized order with the same governing evidence and no workflow labels. It was a different session of the author's model, not independent human validation. A model can share the author's blind spots. The answer key and workflow verdicts were not supplied to the participants.

## Reconstruction

Evidence identifier `run-Bsi3ob`. Keep the full journal and scoring packet private. The plan records source fingerprints, SDK version, model settings and exact inputs. Offline replay compared each submitted task to the plan and the current revision. The [example](../../software/document-trials/example.json) requested one generation, three workflows and at most two repairs per workflow. Six physical calls ran out of a possible 25; scoring is outside this budget.

| Model | Workflow calls including generation | Reported input | Reported output |
| --- | ---: | ---: | ---: |
| GPT-6.2 Sol | 2 | 2,866 | 419 |
| Jev | 2 | 15,594 | 2,100 |
| GPT-6 Luna | 2 | 3,244 | 99 |

The archive includes the generation once. Do not add it to each row when accounting for total work. Reported units are not bills and need not be comparable across providers. The analyzer does not claim a financial winner.

The live run preceded offline verification hardening. We later bound each score sheet to its randomized label mapping. Before reimporting, we compared every original labeled document and rating with the retained copies and preserved the original sheet. No labels, ratings, documents or workflow outcomes changed. Exported measurements matched byte for byte.

A separate live CLI check (`run-rSYtEp`) changed the contract, supplied a draft and selected only Jev with no repairs. The recorded requests contained the changed requirement and exact supplied draft with zero generation calls. This check is not part of the three-arm timings.

The offline checks exercised changed contracts and supplied drafts, a conflicting score submission, a simulated false acceptance and a torn journal copy. They were not additional live results. The next research decision is whether to collect a held-out sample. First agree on independent scoring of material versus stylistic changes, prices or quota measures and a plan for the uncertainty of paired differences. Do not extrapolate from this one synthetic policy.
