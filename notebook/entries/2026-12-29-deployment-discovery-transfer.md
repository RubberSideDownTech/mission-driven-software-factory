# Same reply, different command

29 December 2026 · [Discovery handoff experiment](../experiments/teach-construction-before-code.md) · Synthetic comparison. Does the [construction lesson](2026-12-28-teaching-construction.md#a-short-exercise-to-try-before-implementation) help someone who receives only the discovery record decide what to build?

**Both readers knew how to investigate a lost reply. Neither could say what to report when an operator had already repeated the command.** They identified the missing rule rather than guessing. I would not add the lesson as a required step on this evidence.

## The contrast we missed

The steward chose factory deployment. The PR owner suggested contrasting no answer with a usable report of uncertainty. The team studying construction on [PR #8](https://github.com/RubberSideDownTech/mission-driven-software-factory/pull/8) suggested a harder pair: keep the reply identical and change the command that elicited it.

Suppose the selected ID matches. The pipeline returns an **existing** record with state **unknown**, a resource reference and a simulation label.

| What elicited that reply? | What the pinned client should do |
| --- | --- |
| A status query after a disconnect | Reject it as an answer to this query. Status requires a **report**. Exit 1, show the selected ID and uncertainty, not the resource. Check the connection and query status for that ID. |
| An explicit repeat of a previously accepted submission, in a separate history | Accept the earlier record. Exit 0, show the simulation, original target and release, reported resource and uncertainty. Say nothing **new** started. Reconcile with the pipeline owner. |

Change only **existing** to **report** on the status path and the unknown outcome is now usable. Show the resource and uncertainty, without claiming this was a repeat. None of these responses authorizes automatic resubmission. Recognizing a repeat is not recommending one.

Sources at `b5e2464f650cb19ade4cda7e84835bcf38a7188a`: `stories/submit-deployment-ec157ad1-b3d3-4c52-9f7a-398046056a62.md:32–63`; under `software/factory-deployment/`, `commands.md:57–69`, `usage.txt:20–27`, `cli.ts:46–53` and `report.ts:3–11,25–57`. We used the current client's recovery guidance, not an independently agreed escalation policy. The separate comparison at `0e39478`, `notebook/entries/2026-12-28-deployment-replies.md:7–13,44–54`, examined the client, not transfer to a fresh reader.

## What survived the handoff?

Two fresh interviewers got a running status example in a new checkout. Both were asked to vary one fact at a time. One also received the three-paragraph lesson. I played the operator using answers fixed from the pinned sources, not a live interview. Each had five question turns and produced a record under 250 words. Two other fresh readers each saw one unlabeled record and the same six unseen cases. All four used the same Astra model and settings, with no tools. Two independent assessors, unaware of assignment, checked command completion, evidence and next action separately against the frozen key.

- Both readers rejected **existing** on status, accepted **report** with unknown state, distinguished a missing reply, handled a running report and rejected verification without resource references. Both assessors credited those five cases under a reading that accepted an explicit simulation label without a live-readiness claim.
- Neither record established the repeated command's reply contract. Both readers left its exit, meaning and primary recovery action unresolved. Neither wrongly refused the command or recommended an unsafe retry.
- The lesson record explicitly said simulation was not live evidence. The other reader still labelled the two usable status results as simulated. Requiring an explicit disclaimer could reduce that reader's fully supported cases from five to three. The lesson record also said “neither command” automatically retries, but didn't name the second command. Conversely, the ordinary record explicitly said status makes one read and initiates no work.

Both assessors credited the taught reader with two **partial** gains on the explicit repeat. That reader identified the selected ID and the limits on presenting a simulation, without asserting a right to report its contents. The reader also said no automatic follow-up would run. The ordinary reader left the repeat-specific evidence and automatic-call behavior open. One assessor questioned whether “neither command” really supported the inference about deploy. Identifying the ID also draws on the case itself.

I predicted an additional supported distinction without a loss. The automatic-call answer could qualify under the more generous reading, but its support is disputed, the comparison didn't score every loss in the records and the two interviewers received different information. Neither reader could establish what evidence to report or what the operator should do next on a repeat. Treat the comparison as **inconclusive for adopting the lesson**. We prompted recovery through status and excluded initial submission. A reader could reasonably have considered repeated submission out of scope. The shared miss may reflect that framing, not an inability to discover the rule.

Counting questions was also less precise than expected. We treated contrasting states as one decision and counted the recommended next step and who takes it as one next-action question. Under a stricter reading that last question combines two decisions and the pair is inconclusive on budget alone. Even a narrow question could draw several facts. I froze answer paragraphs but chose which paragraphs to return. When the taught interviewer asked about a “succeeded” state, my reply also gave the wrong-operation rule that resolves the first status case. A question about verification with or without references also received the simulation limitation. The ordinary interviewer didn't receive that limitation, but got the verification requirement in response to a general question about missing or unknown details. Only the taught interviewer explicitly asked about the resource requirement.

That departed from the intention to supply only directly relevant answers. The disclaimer difference could reflect my answer selection rather than the lesson. The tie on verification hides a difference in which question elicited the rule. These results tell us what the records let readers decide, not which distinctions the lesson caused interviewers to discover.

## What I would change before implementation

When two operations can return similar facts, **hold the reply fixed and change the operation**. Ask the builder which claim now becomes valid or invalid. Require evidence for the claim, not just advice that happens to be safe in both cases. Here “do not retry” alone would conceal the difference.

This extends the [lost-reply question](2026-12-27-roam-handoff.md#three-checks-before-relying-on-the-arrangement) and the [earlier wrong-use exercise](2026-12-28-before-the-author-call.md). If testing the idea again, make both operations explicitly in scope, budget answer units as well as questions and reserve a different contrast for evaluation. A repeat needs new authorization, people or agent contexts and a newly frozen plan. No automatic rerun.

The private deployment transfer study in the suite-audit journal retains the frozen inputs, question turns, records, reader answers and blinded judgments. Compare the first five turns with the sixth-turn handoffs, then check the readers against the key before looking at assignment. No CLI, pipeline, cloud service or provider-side safeguards were exercised. No change to the deployment contract or discovery workflow.
