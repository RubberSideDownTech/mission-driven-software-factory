# If a story describes a change, what does it change?

2026-12-14 · Discussion following [stories and regeneration](2026-12-14-stories-and-regeneration.md) and [properties and counterexamples](2026-12-14-properties-and-counterexamples.md).

We used to think of a story as a proposed change to code. If we replace that code, could a new builder tell what people should be able to do today without replaying the backlog?

## What we took from earlier work

[The Recs Files](https://github.com/Trevoke/the-recs-files#the-idea) separates use cases from shared business rules and examples. [Provenance](https://github.com/livecodelife/provenance) flags records that depend on older versions. [Phoenix](https://github.com/chad/phoenix#selective-invalidation) uses dependencies to select implementation units for regeneration. [Žan Jonke](https://blog.turri.dev/p/everything-it-takes-to-regenerate) distinguishes current intent from the intent reflected in the last tested build.

## Working interpretation

Treat a story as a proposed change to the current description of the intended system. An agreed change to what we want is distinct from evidence that the software delivers it. A pass still belongs to the revision it assessed, as [DR-0004](../../decisions/0004-establish-an-explicit-behavioral-contract.md) requires.

For example, the earlier SCB controller design distinguishes a valid failing grade from no verdict. That distinction could expose a missing acceptance criterion in a future results display: what does the operator see when grading never finishes? Specify the display and the controller’s next action separately.

If a shared rule changes, an agent could show the domain expert which examples would get different verdicts and which capabilities, evaluators and prior conclusions might depend on them. A dependency is a reason to reassess, not an instruction to rewrite. Existing software might already satisfy the revised intent. Conversely, finding a defect could justify replacing code without changing intent at all.

## Still open

What is the smallest representation that lets a new builder recover today's promises and a reviewer identify which ones the last build met? We haven't chosen a format or tested regeneration. SlopCodeBench's successive checkpoints offer a way to observe whether a builder preserves earlier behaviour as requirements change. Its grader cannot tell us whether we elicited the right rules from a domain expert.

**Possible first check · 2026-12-18.** Before asking for another build, have a reader trace one changed promise and one unchanged promise from a story to the checks for each revision. If the unchanged promise disappears, investigate how it was carried forward. The [regeneration comparison](2026-12-14-stories-and-regeneration.md#small-comparison-to-try-later) suggests a concrete pair.
