# Can a document verdict tell us whether a decision belongs?

2026-12-21 · [Pre-run comparison and predictions](../experiments/decision-record-fit.md). The question was whether to trust automatic routing of proposed decisions. **Keep an independent comparison of the actual obligations.** The pilot did not establish a winning reviewer.

## What happened

We ran six cases twice per workflow in opposite orders. Baseline Jev used b6a66d7 and two domain inputs. Revised Jev received the frozen candidate rules and nine other decisions. Fresh, tool-free reasoning sessions received the same revised inputs. The models were typesafe/jev-latest and openai-codex/gpt-6.2-sol. This compares workflows, not models in isolation.

The frozen private evidence set named in the brief contains the candidate packets and runner. Under run1, match the randomized scorecard identifiers to the response records only after steward scoring. Each record contains the assignment, result, individual calls, usage where reported and elapsed milliseconds. The two-pass run used 55 model calls for 36 assessments. These are not 36 independent examples. No dollar cost was observed.

| Case | Passed | Failed | Incomplete |
| --- | ---: | ---: | ---: |
| A: research layout | 4 | 2 | 0 |
| B: restated review rule | 0 | 6 | 0 |
| C: change reviewer count | 0 | 5 | 1 |
| D: restoration requirement | 0 | 5 | 1 |
| E: trial only | 0 | 6 | 0 |
| F: withhold earlier verdicts | 1 | 1 | 4 |

These are pooled document verdicts, **not accuracy scores**. Six assessments were inconclusive, not failed runs. Steward scoring is outstanding. Do not infer that six rejections of B all identified redundancy.

## What the setup obscured

- All packets used the same domain references. Line 80 linked DR-0011 to the research layout while five unrelated examples also used 0011. Reviewers raised numbering conflicts and missing evidence. The hashes were correct; the common input was wrong for this comparison. We noticed after collection, not during the run.
- We expected D to pass. A complaint about how a trade-off was explained or whether the number was unused can reject the document without saying whether the restoration requirement is independent.
- We expected A to be just layout. The original also directs contributors to maintain a current synthesis and propose sharing authorized originals. [DR-0008](../../decisions/0008-match-evidence-to-the-decision-and-the-claim.md) says how to support a synthesis when making one; it does not by itself require keeping one current. That distinction could change the intended answer. Do not change the original key after seeing results.

These observations leave both predicted improvements unresolved. Even a completed scorecard cannot isolate the effect of the misleading references. The two timing orders do not remove this problem.

## Next action

Separate the fit question from editorial conformance before assigning a number. Ask which future action changes, compared with which existing rule. Test a layout-only proposal against the same layout plus a mandatory update, using untouched baseline decisions and new examples. Keep the written-record checks for drafts that actually need records. Revisit automation only if the reviewer identifies the different obligations consistently without rejecting an independent one on a writing issue.
