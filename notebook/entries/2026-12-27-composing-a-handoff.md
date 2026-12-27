# Could an agent assemble a line that enforces the handoff?

2026-12-27 · We called a word counter a gate. It wasn’t one.

In a December 25 teaching exercise, a fresh Roam subagent drafted a synthetic operator update with a 45-word limit. A second, fresh subagent reviewed it against the same requirements. The reviewer accepted the 40-word note and rejected a deliberately misleading alternative that counted missing results as failures.

The coordinating agent reported that the length check had passed. When the operator asked where to inspect it, we found that the coordinator had counted words but hadn’t made review conditional on the count. We checked the unchanged note against the limit afterwards. **The note met the limit. We never sent an overlong note through the line.** For authorized inspection, compare the first handoff and the correction in the private Run 17 exercise. The conversations were separate; we didn’t test permission isolation.

## A question for the next line

[DR-0012](../../decisions/0012-favor-composition.md) lets a combination serve as a machine. Could an agent given the machines’ contracts assemble a reusable check for a new situation? The main agent chose when to call the reviewer. It didn’t generate a workflow.

A useful first distinction is what happens **before** a reviewer sees the note:

| Case | What a proposed line should do |
| --- | --- |
| 45 words | Send the note for independent review. |
| 46 words | Return it to the writer. Don’t call the reviewer. |
| Counter unavailable | Stop and restore the check. Don’t ask the writer to revise. |

Inspect which machine actually ran next, not just the displayed verdict. A line that sends every note for review could have produced our observed success.

**Research question:** When a new situation recurs, would a line drafted by an agent save work over a fixed line without weakening the checks? Include the cost of composing and reviewing it when judging [whether reuse pays](2026-12-19-assembly-line-knowledge.md). We haven’t compared them. Start with a draft for review, not an agent changing a running workflow. The factory still owns the required checks and permissions. A draft runbook needs [human approval](../../domain/charter.md#4-artifact-authority-tiers) before operational use.
