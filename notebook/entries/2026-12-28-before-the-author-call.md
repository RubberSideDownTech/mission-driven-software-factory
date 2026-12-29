# After approval, what may the next actor still choose?

28 December 2026 · [Design comparison](../experiments/before-the-author-call.md) · [Separate delivery simulation](../experiments/who-supplies-the-approved-batch.md)

A governing review failure with two valid edit requests and repair budget authorizes one call to the author. A caller copies the approved batch, drops one finding and passes the result on. Can we expose that mistake before implementing the workflow?

The [existing story](../../stories/authorize-document-edits-60acbfaf-d628-4ac3-83f3-c0a1d9ecf871.md) already requires all or nothing. We tested how that agreement reached an interface and proposed examples, **not** whether an interviewer would have discovered it. Nothing here diagnoses a defect in the existing document tool.

## A lesson didn't change the measured protections

Four fresh readers received identical story excerpts, input types, two fixed function signatures and guidance to contrast examples and prevent illegal states. One Astra and one Opus reader also received the [short construction exercise](2026-12-28-teaching-construction.md#a-short-exercise-to-try-before-implementation). Each proposed declarations and four examples without the implementation or our challenge cases. We ran strict type checks, not the readers' programs: they supplied no bodies.

I predicted the extra instruction would help at least one pair protect the approved contents or context. We saw **no within-pair difference** on the planned compiler probes.

- All four admitted the ordinary call after checking the decision. All rejected a raw review, an unchecked possibly absent result and a replacement array of unvalidated findings.
- Both Astra designs used a private class field. Both rejected a spread copy with a changed draft. Both Opus designs used a symbol property. Both accepted it. Model and representation varied together. This isn't evidence for choosing a model.
- All four allowed changing the original input between approval and dispatch. That needn't cause harm if the approval preserved a separate snapshot. All four allowed calling twice, as predicted.

Two assessors who didn't know the assignment judged all four example sets able to distinguish six of seven selected wrong outputs: partial or split delivery, leaking the valid part of a mixed batch, losing the recorded rejection or reason, substituting the contract and issuing a new call on replay. This was judgment about written examples, not executable detection. None explicitly tested a valid edit whose outcome sounds like a prohibition, such as “Do not include notes.” That matters because the [earlier routing study](2026-12-22-structured-feedback.md) describes confusing prohibitions in the document with instructions not to edit it.

The scoring missed some potentially useful variation. One taught reader explicitly tested changing the original input after approval. Conversely, our fixed signatures already distinguished a review from approval and forced the decision to return either an approval or nothing. That made it harder to observe whether a reader would invent the distinction or choose to return the hold reason. Four drafts on one story do not settle the value of teaching.

## A different way to copy changed the result

In follow-up probes the private-field designs rejected even an **unchanged** spread copy. That diagnostic didn't mean the compiler compared the drafts. The symbol designs accepted a spread copy carrying just the first already-approved finding in a nonempty tuple. Replacing the whole array with ordinary unvalidated findings had failed on its shape, not demonstrated preservation of the approved set.

All four rejected direct writes to the read-only draft. Yet all four accepted `Object.assign({}, batch, { draft: "another draft" })` as the argument. They also accepted that form of copy with just the first finding. No cast or weakened compiler setting was needed. Passing a type check still didn't tell us what a receiver would see.

## Measure the receiver

We then wrote a separate synthetic program starting **after** approval. These are our designs, not implementations of the four submissions. An in-memory recorder captured each delivery. We fixed the approved two-finding input and changed who supplied the contents. The operation closed over a copy of the batch and the recorder. Its optional guard remembered whether that particular operation had already been used.

| Attempt | Caller supplies approved object | Captured `send()` | Captured, guarded `send()` |
| --- | --- | --- | --- |
| Copy with another draft | Wrong draft received | Original | Original |
| Copy with only the first finding | One finding received | Both | Both |
| Use original and copy of one authorization | Two calls | Two calls | One call |
| Two distinct authorizations with equal content | Two calls | Two calls | Two calls |

All three delivered the unchanged batch once in the ordinary case and preserved it when the input's nested evidence changed after approval. The negative control captured a shallow copy instead: the recorder saw the changed evidence. Giving `send()` a replacement argument directly failed compilation. Attaching extra properties to its wrapper still compiled, but the operation never read them. The one-use guard worked **at runtime**, not by type checking. These observations matched the follow-up predictions.

This suggests separating permission to **use** a decision from permission to **change** it. It does not establish durable deduplication, correct approval, replay safety, recovery after a failed send or reliable delivery to a real author. Our receiver was synchronous and never threw.

## Where to try this in the factory

The [story guidance](../../stories/story_spec.md#work-with-the-domain-expert) already asks what the recipient can access. Before adding another interview checklist, try one wrong use between [choosing the contract and implementing it](../../software/implementation_spec.md#choose-the-contract):

1. **Discovery:** Ask what the recipient can still choose. If a case changes the decision and the agreement is silent, take the smallest contrasting example back to the person. Don't ask again when the story settles it.
2. **Story handoff:** Give the permitted case and a plausible, nearly identical violation. Here, delivering both edits once is legitimate; delivering only the first in one call is not. Observe the actual findings as well as call count.
3. **Before building:** Sketch the operation and try that wrong use. If it compiles, find out whether the operation can act on it. Move the choice to the actor who owns it, or name the runtime check and the independent observation that would expose a mistake.
4. **Review:** Attempt a different violation against the same promise. Keep checking legal alternatives so that blanket refusal doesn't look like safety.

The deployment-reply study (`notebook/entries/2026-12-28-deployment-replies.md`) on a separate local branch (`0e39478`, lines 3–11 and 19–46; not part of this checkout) reports that existing checks missed verification without references. A nonempty evidence type rejected the edit; swapping two valid identifiers still compiled. We read that report, not its private execution evidence. Like the [SCB synthesis](2026-12-28-teaching-construction.md), it suggests asking what a type actually establishes. The three studies have different units; don't pool their counts.

Next compare an ordinary story handoff with one that asks the builder to demonstrate a wrong use. Keep the existing story and time budget fixed. Withhold a second mistake from both. If only the rehearsed example improves, or if more valid behavior gets blocked, don't add a gate. This proposal does not replace the [owner-led discovery comparison](../experiments/teach-construction-before-code.md).

## Retrace

Use the private before-builder study in the suite-audit journal. The setup fixes the story excerpts at `d41ebed`, prompts, assignments and challenge key. Compare the four designs, original and follow-up consumers and diagnostics; the masked example sets and judgments are separate. The delivery folder holds its own prediction, program, expected and actual payloads and call counts (four variants including the shallow control, six cases each). Bun 1.4.5 on Linux, strict checking, synthetic inputs and restricted execution without network or credentials. No author service or repository implementation ran.
