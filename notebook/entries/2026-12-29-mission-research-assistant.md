# When should the research assistant bring the team back in?

2026-12-29 · Domain discovery with the factory steward. This is a handoff, not an approved operating policy or evidence that a product works. It follows the [research briefing discussion](2026-12-22-second-brain.md) and the [question of how an agent recovers unfinished work](2026-12-23-factory-learning.md#what-would-the-next-agent-need).

## What prompted this

A hypothesis stayed in one workstream's notes until the steward asked about it. The steward then had to connect two related investigations. Better search alone would not have done either job. In particular, a search of committed main and the caller's HEAD cannot establish that no draft exists elsewhere. The [proposed milestone story](../../stories/account-for-learning-be2058df-cd02-4be0-8723-df77dc4d2668.md) addresses recording, review and chat handoff. It does not yet settle coordination between sessions or changes of direction.

## What the steward wants

- **One conversation, many contributors.** A mission team can include several domain experts working directly with the factory. The team owns learning goals and guardrails. Agents own the work within those limits. The steward wants to interact through chat, or eventually a shared view, without maintaining files or chasing reviews.
- **Active coordination.** In the missed handoff, the assistant should have known about both investigations, recognized the connection, brought the agents together, ensured the finding was recorded and independently validated, followed it through, and briefed the team on material changes or decisions. It should not take a person relaying messages to make that happen.
- **Focus.** Apply Lean to both factory research and client work. Limit work in process and account for dependencies. The steward expects spending limits at the service, not a second billing system in the assistant. A spending allowance doesn't make work important or prove capacity. Check actual enforcement before relying on a limit.
- **Learning, not confirmation.** A well-run experiment can succeed as an investigation even when the predicted improvement doesn't occur. Observe what people do with the software and whether their outcomes change. Passing technical tests alone settles neither question. See [DR-0009](../../decisions/0009-optimize-for-validated-learning.md).
- **Involve the team when the proposed direction changes, at least initially.** The earlier suggestion that the assistant could silently switch obstacles so long as the target stayed fixed missed the team's need to understand how the investigation is evolving.

## One case to take forward

Illustration only. The team wants referral processing to fall from 48 hours to 24. Automating data entry cuts that step by 80%, but the total remains 48 hours. The largest observed wait is now for approval. That makes approval a candidate for investigation, not a demonstrated cause or permission to change the approval rule.

Keep three answers separate: **Did the experiment finish? What did the evidence say about the prediction? Was the target achieved?** Here it finished, the predicted overall improvement wasn't observed, and the target remains open. If the end-to-end timestamps were lost instead, the overall effect would be unknown. Recover or repair the measurement rather than report no improvement.

My recommendation: keep the original prediction, link the dated result, and have agents pursue independent checks of the evidence and interpretation. A missing check stays visible; it isn't a pass. Bring the team a short message in its existing conversation: what changed, what is still uncertain, what to investigate next and why. Do not make the team reconstruct the evidence from other sessions.

**Open decision:** After proposing the shift from data entry to approval delays, must the assistant wait for the team to confirm the shift, or may it proceed within existing authority after notifying them? For the first use I would wait for confirmation of that change, not routine research steps. Neither a notification nor that confirmation overrides the [rules for experiments](../experiments/experiment_spec.md), [independent review](../../decisions/0002-validate-artifacts-at-handoff.md) or [integration](../../decisions/0007-review-public-changes-before-integration.md).

## What to leave open

- The steward leans toward one shared assistant per mission. Model an investigation separately from its chat sessions. Don't decide the number of assistants by counting repositories or installations. A shared Roam now and separate client installations later are possibilities, not a deployment decision. Revisit before client onboarding: [private workspaces alone didn't establish isolation](2026-12-27-roam-grants.md#what-the-machine-rule-allowed).
- One active target and two investigations were suggestions, not agreed limits. Revisit exact limits and prioritization when work competes for capacity. Capture promising ideas without automatically starting them.
- Less human engineering effort per validated outcome is a hypothesis. Check quality, maintenance effort and rework as well as time before claiming improvement. See [the original engineering question](../index.md#what-should-we-try-next).

Narrow now to the chat handoff above, using supplied evidence. Can the team understand and influence the next move without coordinating agents itself? Watch for reminders, an unannounced pivot, an unsupported conclusion or unnecessary requests for approval. Leave automatic launches, a visualization and the full portfolio for later. No experiment ran in this discussion.
