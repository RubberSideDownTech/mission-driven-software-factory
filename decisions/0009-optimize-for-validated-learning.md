# DR-0009: Optimize for validated learning, not implementation throughput

## Context

The [outer loop](../domain/glossary.md#core-loops--architecture) decides what to learn next. The [inner loop](../domain/glossary.md#core-loops--architecture) builds and verifies what we agreed to try. A faster inner loop can still leave us waiting for the evidence that matters. We can spend weeks refining a report and pass every test without finding out whether its intended reader can use it to make a decision.

## Decision

The inner loop serves the outer loop. Prioritize reducing the time and cost of obtaining trustworthy evidence for the next mission decision over increasing the volume or speed of delivery.

Before building, identify the decision, whose work we need to observe and what outcome could change our minds. Agree on [observable behavior](0004-establish-an-explicit-behavioral-contract.md) and resolve questions that affect safe use, authority or the validity of the evidence. When the remaining choices are reversible and actual use would teach us more than further discussion, stop designing and deliver the [smallest usable experiment](0003-try-the-simplest-thing-that-could-work.md). Keep the agreed checks and safeguards.

After delivery, observe the intended user doing the work and ask what helped or got in the way. Return successes, failures and surprises to the [lab notebook](../domain/glossary.md#core-loops--architecture). Distinguish a missed promise from a mistaken assumption about what the user needs. Use the [evidence appropriate to the decision](0008-match-evidence-to-the-decision-and-the-claim.md) to continue, change direction or stop. If we have only verified the software, say what remains unknown.

## Consequences

We can discover a wrong assumption before investing in more features, but we may rework or discard software that met every [acceptance criterion](../domain/glossary.md#story-writing). A failed experiment can still inform a good decision.

Quick feedback can expose friction without establishing mission impact. When outcomes take longer to observe, we must wait for that evidence rather than substitute a faster technical measure.
