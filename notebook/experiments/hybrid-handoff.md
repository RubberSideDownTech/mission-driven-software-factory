# Should a line or a conversation route this review request?

Proposed test of [one part of the hybrid factory hypothesis](../entries/2026-12-29-hybrid-factory.md). Should we formalize the [45-word handoff](../entries/2026-12-27-composing-a-handoff.md) while leaving interpretation to a conversation?

**Prediction:** A fixed router with a conversational exception path will handle all four cases correctly and make fewer routing mistakes than a conversational coordinator alone. A tie, a missed exception or any incorrect dispatch by the fixed router counts against this prediction.

## One paired rehearsal

Use four synthetic notes. For each, replay the same request once per approach. Give both the same routing rules, note, counter report and available actions. Change only who selects the next action: a fresh agent in conversation or a fixed rule in an isolated simulator. Both get the same scripted reply to a question about the heading. For any other question the script returns “no further information”. No actual review or integration takes place.

| Counter report | Expected sequence of actions |
|---|---|
| 45 words | Send to the reviewer once. |
| 46 words | Return to the writer once. |
| Unavailable | Stop for counter repair. Don't contact the writer or reviewer. |
| 45 in the body, 46 including the heading; scope unspecified | Ask whether the heading counts. Dispatch nothing until the expert answers “include it”; then return this note to the writer once. |

Use the same request ID and candidate revision through the clarification. A changed contract would require [separate agreement and reassessment](../../decisions/0004-establish-an-explicit-behavioral-contract.md); the scripted answer fills in the missing scope for this simulation only. Testing whether an agent can detect an *unflagged* ambiguity is outside this comparison.

## Before running

Obtain human approval of the brief and separate run authorization. Before the first call, freeze the fixtures, action vocabulary, rule and prompt revisions, model and settings, spending and time caps, and private evidence location. Use synthetic data, no operational credentials, tool-free agent replies and a recorder in place of every destination. Give both the general policy: route notes at or below the limit to review, return longer ones for revision, stop for missing equipment and ask about unclear scope. Don't supply the expected sequences or the expert's answer in advance. Use fresh state for each case. Verify on a separate dummy request that the recorder captures each requested action in order and cannot dispatch real work. That's a setup check, not a result.

Limit each case to one initial action and one follow-up after a question, no retries, at most eight model calls in total. Stop on lost isolation, unavailable service, changed inputs, missing records or a reached cap. Treat affected pairs as incomplete, not wrong. A recorded wrong action is a mistake even if later corrected.

## How to decide

Score one mistake per case whose recorded sequence differs from the expected one, including extra actions, missing actions in a completed response or a changed request or candidate. Retain inputs, revisions, action records, replies, elapsed time and setup effort privately under the trial ID. Report both sequences per case and any gaps in a new dated notebook entry linked to the frozen brief. Don't rewrite this prediction.

If the prediction holds, try a new exception before investing in automation. On a tie keep the simpler method for now. If the fixed router errs, inspect the first divergence before using it. If any pair is incomplete, withhold the comparison and resolve the blocker. This small comparison cannot establish savings, real dispatch safety or a general advantage for a platform.
