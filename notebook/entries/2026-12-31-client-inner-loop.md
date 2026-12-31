# When should the client inner loop stop and ask?

31 December 2026 · A design question for the first [story-to-PR workflow](2026-12-31-story-to-pr.md). Start with one promise that matters to the client. Can we carry it from a conversation to an independent check and bring back the smallest example that challenges it?

**General verification research is settled for now.** We have enough to start building the client inner loop. The next useful evidence should come from [testing the factory or using it on authorized work](../../decisions/0009-optimize-for-validated-learning.md). Reopen a specific question when new evidence could change a decision.

## One example, two loops

Take the [fictional reminder service](2026-12-27-roam-handoff.md). The client wants reminders sent only to people who consented. Imagine the system sends nothing when someone declines and nothing when the consent service is offline. In both cases it displays “declined.”

**Outer loop: what should we learn?** Ask the client about those two cases. Should staff be able to tell them apart? A rule inferred from the code could preserve the very mistake the client wants to change. Suppose we agree that neither case sends a reminder, but an unavailable service must leave consent unknown. Whether that distinction helps staff follow up remains a question for actual use.

**Inner loop: did we build what we agreed?** Give the builder and independent reviewer the [same version of the promise](../../decisions/0004-establish-an-explicit-behavioral-contract.md). Before and after the change, check both what staff see and what reaches a simulated sender. Counting messages alone would miss the mistake. Include an agreed case where a reminder should go out, so suppressing every message can’t pass.

| What comes back | Where the work goes next |
|---|---|
| The service was offline and the screen said “declined.” | Keep the replay. If the check reflects the agreement, return the defect to the builder and review the new revision. |
| The screen said “unknown,” but the test expected “declined.” | Correct the test against the agreement. Don’t change the product to satisfy it. |
| The test runner stopped before reporting what happened. | Recover the evidence. A missing report alone doesn’t establish a product failure. |
| The service recovered later. Should a reminder go out automatically? | Take that unanswered question to the client before adding a retry. |

## What the two Huntley articles add

[Loops of agony](https://ghuntley.com/agony/) suggests mining code for properties and searching for counterexamples before fixing anything. Our [earlier question](2026-12-14-properties-and-counterexamples.md) was whether the same example could challenge both the proposed rule and the implementation. Preserve the agreed rule and a concrete replay that can outlive the code or test tool.

In [Huntley’s quine relay](https://ghuntley.com/quine/), byte-for-byte recovery is the goal. The [runner](https://github.com/ghuntley/blood-ouroboros/blob/f04f0cf28ef704a13cfc271ee92d6f934c10ac22/relay/relay.py#L86-L113) feeds each output to the next stage and checks the original bytes after each lap. The [audit](https://github.com/ghuntley/blood-ouroboros/blob/f04f0cf28ef704a13cfc271ee92d6f934c10ac22/relay/audit.py#L24-L41) can report that the recorded steps connect correctly even with a lap unfinished. We inspected the source but didn’t run the relay. A consistent history, a finished run and a correct result answer [different questions](2026-12-29-workflow-signals.md).

## When we build it

On the first authorized story, try a pair of contrasting examples before generating a whole catalogue. Check that the PR’s latest commit is the exact revision independently reviewed. A late pass for revision A must not clear revision B. Keep unexpected findings separate from permission to repair them.

## What would reopen the investigation?

[Ben Holmes’s checklist](https://x.com/BHolmesDev/status/2138414486814089223) adds two questions for onboarding: are the existing tests good examples for agents to copy, and how long does it take to get useful feedback? His prediction about giving up line-by-line review isn’t evidence that we can safely do so.

| Evidence from the work | Question to reopen |
|---|---|
| A consequential mistake gets through, or a check rejects a legitimate change. | **Effectiveness.** Are we checking the right thing? [A wrong display passed 126 scenarios](2026-12-28-teaching-construction.md) until we checked the individual attempt as well as the total. If examples still miss cases, would bounded property-based testing expose an unfamiliar fault or make it cheaper to explain? |
| The same check repeatedly delays a repair or creates extra work. | **Cost.** Which checks belong on each edit, at handoff or in a longer run? Count time to useful feedback and [human minutes through review and rework](2026-12-31-client-handoffs.md). |
| We have comparable changes of one kind with both the factory’s verdict before human review and what the human found on that exact revision. | **Trust.** What did human review alone catch? Include later defects both missed. Agreement alone doesn’t establish that less review is safe. |

For this workflow, defer research into additional testing tools, formal methods and language migrations until a specific risk or observation warrants it. Keep [independent review](../../decisions/0002-validate-artifacts-at-handoff.md) and [human integration approval](../../decisions/0007-review-public-changes-before-integration.md) in place.
