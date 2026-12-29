# When should a conversation become an assembly line?

2026-12-29 · In a discussion about whether to reuse existing agent workspaces, we agreed on a **working hypothesis**, not a tool choice:

> A software factory is a continuously evolving combination of ad hoc conversations and repeatable assembly lines. Conversations handle uncertainty, discovery and exceptions. Assembly lines provide reliable execution of understood work. The factory learns by observing both and adjusting the boundary between them.

The important word is **both**. A conversation can commission a line. A line can also encounter a case nobody anticipated. In that case, pause the affected work, bring the question and the evidence to someone who can resolve it, and check what the answer changes before continuing. Repeated exceptions might mean we standardized the wrong thing.

## Why try this?

In the [word-count exercise](2026-12-27-composing-a-handoff.md), a coordinator counted words but didn't make review conditional on the count. The submitted note met the limit. We don't know whether an overlong one would have reached the reviewer. A successful example didn't distinguish a reliable gate from a good choice on that occasion.

That makes routing worth testing, not every conversation worth automating. The [event discussion](2026-12-17-event-driven-software-factory.md) separated receiving a report from deciding what to do about it. The [recovery walkthrough](2026-12-27-roam-handoff.md) asked what another operator would need if the original conversation disappeared. Together these suggest keeping the attempt, evidence and unresolved decision available independently of the chat.

## What would change our minds?

[Compare two ways to handle a review request](../experiments/hybrid-handoff.md). If routing by conversation works equally well on the same cases, don't add a line on that evidence. If a line routes ordinary cases correctly but sends an ambiguous case through without clarification, reconsider where it ought to stop. Neither result would settle which interface to use or establish the best mix across the factory.
