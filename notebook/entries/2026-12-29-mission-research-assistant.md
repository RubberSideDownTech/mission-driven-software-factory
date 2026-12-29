# When should the research assistant bring the team back in?

2026-12-29 · Domain discovery with the factory steward. This is a handoff, not an approved operating policy or evidence that a product works. It follows the [research briefing discussion](2026-12-22-second-brain.md) and the [question of how an agent recovers unfinished work](2026-12-23-factory-learning.md#what-would-the-next-agent-need).

## What prompted this

A hypothesis stayed in one workstream's notes until the steward asked about it. The steward then had to connect two related investigations. Better search alone would not have done either job. In particular, a search of committed main and the caller's HEAD cannot establish that no draft exists elsewhere. The [proposed milestone story](../../stories/account-for-learning-be2058df-cd02-4be0-8723-df77dc4d2668.md) addresses recording, review and chat handoff. At the time of the discussion it did not yet settle coordination between sessions or changes of direction. See the [follow-up below](#follow-up-on-december-29-wait-for-team-confirmation).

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

**Question at the time:** After proposing the shift from data entry to approval delays, must the assistant wait for the team to confirm the shift, or may it proceed within existing authority after notifying them? For the first use I would wait for confirmation of that change, not routine research steps. Neither a notification nor that confirmation overrides the [rules for experiments](../experiments/experiment_spec.md), [independent review](../../decisions/0002-validate-artifacts-at-handoff.md) or [integration](../../decisions/0007-review-public-changes-before-integration.md).

## What to leave open

- The steward leans toward one shared assistant per mission. Model an investigation separately from its chat sessions. Don't decide the number of assistants by counting repositories or installations. A shared Roam now and separate client installations later are possibilities, not a deployment decision. Revisit before client onboarding: [private workspaces alone didn't establish isolation](2026-12-27-roam-grants.md#what-the-machine-rule-allowed).
- One active target and two investigations were suggestions, not agreed limits. Revisit exact limits and prioritization when work competes for capacity. Capture promising ideas without automatically starting them.
- Less human engineering effort per validated outcome is a hypothesis. Check quality, maintenance effort and rework as well as time before claiming improvement. See [the original engineering question](../index.md#what-should-we-try-next).

Narrow now to the chat handoff above, using supplied evidence. Can the team understand and influence the next move without coordinating agents itself? Watch for reminders, an unannounced pivot, an unsupported conclusion or unnecessary requests for approval. Leave automatic launches, a visualization and the full portfolio for later. No experiment ran in this discussion.

## Follow-up on December 29: wait for team confirmation

The steward confirmed the choice for the first assistant: **present the finding and wait for team confirmation before pursuing a new direction**. Notification alone would keep the team informed but could leave them unable to influence the next move. Routine work within the agreed direction and existing limits continues.

In the referral example, checking the 48-hour measurement is routine. Assigning a new investigation into approval delays must wait. “Why approval?” asks for an explanation; it does not confirm the change. “Yes, investigate approval delays” confirms that direction, not a change to approval rules. The [revised handoff story](../../stories/account-for-learning-be2058df-cd02-4be0-8723-df77dc4d2668.md#ac-12) carries this distinction into the two-session example. This is an intended behavior, not a report of a working assistant.

## Follow-up on December 29: how much to specify before trying it?

The steward chose this handoff as a case for the [minimum sufficient constraints question](2026-12-16-minimum-sufficient-constraints.md). Keep the 15 criteria at `f0c638c` fixed. Start with a small working interaction. The steward's hypothesis: when an expert can try each change immediately, building and trying may resolve uncertainty sooner than specifying more up front. A longer wait for answers may justify more preparation. Showing something that ignores known requirements can waste the expert's time at either speed.

For the next walkthrough, distinguish a new need discovered through use from an agreed rule the builder missed. Record time to a usable decision, waiting for feedback, repeat explanations and rework separately. A quick first response may still lead to a slower decision. Preserve the safety and review requirements. As in the [earlier report walkthrough](2026-12-24-building-through-use.md), one interaction can suggest a change, not establish an optimal set of artifacts. A later comparison or regeneration study would need its own brief and authority.

## First build: can an agent see the question?

At `7b3d9e0` the only new runtime artifact was a [project skill](../../.agents/skills/research-handoff/SKILL.md). Later edits changed its body, not its description. In a disposable Pi Roam 1.11.0 test server, hiding the question in the skill body left it out of the model's initial skill list. Both examples failed. Putting it in the description reached the model input before a mid-investigation reply and a closing reply, at the project root and in a subfolder. Strict Bun passed; two [Cucumber scenarios](../../software/notebook-milestone/handoff.feature) passed (12 steps).

The model replies were scripted. Project skills must be enabled. The [test setup](../../software/notebook-milestone/steps.ts#L21-L25) created a `.git` directory. It did not test a linked worktree, where `.git` is a file. These checks establish prompt delivery in that setup, not judgment.

To repeat in isolation, use a disposable copy with Node 26.15.1 and Bun 1.4.5, clean home and temporary directories, and no credentials. Stage trusted dependencies with `npm ci --ignore-scripts` in `software/` and `software/notebook-milestone/` from the locks. In the latter run `bun check --no-script` and `npm run acceptance` with external access blocked. The private first-build record retains results and the negative control.

Separately, I relayed the captured skill listing to two fresh, read-only agents with different synthetic measurements and to a coordinating agent. All three requested the skill. The coordinator distinguished faster entry from unchanged turnaround and asked the team to confirm a shift to approval delays. The fixture supplied their roles, the relay and a common sample; it didn't test automatic session discovery, writing, independent validation, recovery or enforcement of the wait. No deployment. The next feedback is the team's reaction to that briefing, not another claim about agent autonomy.

## First steward feedback: use a real factory decision

2026-12-29 · Instead of choosing whether to investigate approval delays in the fictional referral case, the steward asked why we used synthetic data when the factory has real work available. We already had a [precedent for using a real report during discovery](2026-12-24-building-through-use.md#what-changed-while-we-used-it). The walkthrough didn't tell us whether the assistant helps the steward make a real decision.

Keep the synthetic examples for repeatable checks. For the next chat handoff, use permitted evidence from the actual investigation: the steward had to connect two workstreams, and in the first build I still relayed the findings myself. Can the assistant surface one relevant connection without the steward acting as messenger? Distinguish an agent finding that connection from a person supplying it in the task.

## December 29: what did two real workstreams let us recover?

The steward agreed to use the factory's own work for discovery. I applied the skill manually, asked two agents for the existing evidence and next decision, and checked the references they supplied. These were different cases, not two measurements of one outcome.

- **A record can exist without showing up in search.** The agent from the original handoff identified a staged entry, proposed brief and index links. I verified the supplied tree and links directly, outside committed notebook search. The agent reported that review had passed; I didn't inspect the verdict. The brief proposes a comparison related to the [word-count handoff](2026-12-27-composing-a-handoff.md); it is not a result or authorization. The steward's earlier reminder prompted that recording, not the new skill. No replacement draft was needed.
- **A recommendation can exist without being the next assignment.** The work-tracking agent pointed to `0e39478:notebook/entries/2026-12-28-deployment-replies.md:29–48`. It records a verification omission missed by all 35 existing scenarios but caught in eight cases by a separate check. Those were eight manifestations of one fault. The entry suggests further work but doesn't establish who owns it or its current priority. The agent reported further CLI hardening was deferred. I didn't verify that assignment or start deployment work.

Use the existing handoff to distinguish the evidence, the decision still pending and who owns the next action if known. Reuse the hybrid investigation's draft; leave the decision to run its comparison with that workstream and the steward under the applicable rules. Don't add a new registry on the strength of these cases. Revisit if a fresh coordinator still needs a person to reconstruct the next action.

I updated the skill after this exchange. The manual handoff is not evidence that the revised skill will coordinate sessions unprompted. The staged tree may not remain available; the private handoff record identifies the supplied versions. No search expansion or deployment.

## December 29: a fresh reader recovered the evidence, not the priority

At `626b96b` I gave a fresh, read-only assistant the skill and the names of the two topics, not the conversation, recap or source paths. In four request batches I relayed the requested index, workstream titles, two existing status reports and named files. It asked for status covering all nine available titles. No other status was supplied, and the assistant couldn't contact the owners directly. This was a walkthrough of the handoff, not a test of automatic discovery or a fresh implementation.

The assistant recovered the staged proposal, distinguished a reported review from one it had inspected, and explained the deployment finding. It also put regeneration behind sandbox work even though the relayed priority report only mentioned deferring further CLI hardening. The source at `0e39478:notebook/entries/2026-12-28-deployment-replies.md:44–48` proposes a fresh build; it doesn’t rank it against sandbox work. It asked whether the priority still held, without identifying any action in the current task that depended on an answer.

I would not take that question back to the steward yet. The reader lacked direct owner access, not necessarily a team decision. I asked the responsible workstream for the existing decision. Keep a missing fact separate from a proposed change that actually requires team confirmation.

I revised the skill to narrow status requests and avoid inferring an ordering between unrelated recommendations. The two prompt delivery scenarios still passed. They don't establish whether the revised guidance changes decisions. The private recovery record retains the request sequence, the evidence relayed and the response. No test of unattended operation or claim that a registry is unnecessary.

## December 29: the owner had the missing decision

The deployment owner supplied a newer local story. I checked its outcome and safeguards. The operator had replaced the pipeline-only contract studied at `0e39478` with direct provisioning and an independent check of actual resources. The owner reported that the access question was already with the steward. Regeneration was a research suggestion, not assigned work. No research priority question needed to go back to the team. The synthetic finding still illustrates a limit of the old checks; it doesn't validate the new contract.

With the revised skill at `0c1a6aa`, a fresh reader received the old finding and a shorter list of workstreams. It requested the deployment owner first. I relayed that report and the newer story excerpt, then had no further evidence for its second request. The reader surfaced the existing blocker without asking for reconfirmation. Its recommendation to defer regeneration could still suggest it was scheduled. Say “proposed, not assigned” instead.

The question, source list and available evidence changed too. We can't credit the wording change alone. The useful check here was whether the recommendation still applied to the current contract. The private recovery record retains the local story version and walkthrough. Neither that deployment story nor the `0e39478` study is included in this research assistant proposal. No new assignment or access request.

## December 29: one proposal for the next handoff

The publication sweep produced [#16](https://github.com/RubberSideDownTech/mission-driven-software-factory/pull/16) while the original investigation produced [#22](https://github.com/RubberSideDownTech/mission-driven-software-factory/pull/22). The same story, skill and tests appeared twice. Keep #22 as the working draft. These are two accounts of one investigation, not independent confirmations.

Independent review of the implementation remains incomplete. All [15 acceptance criteria](../../stories/account-for-learning-be2058df-cd02-4be0-8723-df77dc4d2668.md#acceptance-criteria) are still unchecked. At the next real handoff, can a fresh assistant find the existing record and recover the current decision from its owner without a human relay, a duplicate draft or a request to confirm something already settled?
