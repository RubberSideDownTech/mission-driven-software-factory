# DR-0012: Favor composition

## Context

Two teams need to send appointment reminders. Each can look up the recipient’s language, choose a message and send it. If both teams put those steps together themselves, both must know what to do when a translation is missing. A change to that policy can leave the teams sending different messages.

## Decision

In the factory and the software it builds, favor composition: combine capabilities through their [behavioral contracts](0004-establish-an-explicit-behavioral-contract.md). Use what each part promises, not how it works internally. In object-oriented code, prefer calling another object over inheriting from its class just to reuse code. A subclass can come to depend on exactly when its parent calls an overridden method.

When another caller needs the same job done, prefer offering the combination as one capability. The caller can then use it in a larger task without reassembling the parts. Both teams could request a reminder without choosing the translation fallback themselves.

In the factory, an [assembly line](../domain/glossary.md#core-loops--architecture) can serve as one [machine](../domain/glossary.md#regulated-execution--control) in another line if it meets that machine’s contract. For example, a line can provide [independent review](0002-validate-artifacts-at-handoff.md) without exposing its internal sequence of checks. Its caller still needs to distinguish a rejected submission from a review blocked by an unavailable check.

We adapt [ideas from object-oriented and functional programming](../domain/references.md#design--problem-framing). Following [DR-0003](0003-try-the-simplest-thing-that-could-work.md), keep a direct solution when there is no current need for another layer.

## Consequences

Callers can share a policy without keeping several copies in sync. But each layer adds another place to look when something goes wrong. A shared operation can also force different callers into the same policy. If one team must postpone the reminder and the other must send an approved alternative, [keep that choice visible](0010-define-abstractions-by-what-their-users-rely-on.md) rather than hiding it to make the parts fit.
