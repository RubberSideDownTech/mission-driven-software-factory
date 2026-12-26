# DR-0004: Establish an explicit behavioral contract before implementation

## Context

A person can describe what they want without spelling out every behavior that matters. An agent may fill in the gaps differently than the person intended. If the same assumptions shape both the code and its tests, the tests can pass even when the software does the wrong thing.

Drawing on [Chad Fowler’s work on regenerative software](../domain/references.md#design--problem-framing), we treat the behavioral contract as an enduring asset and the implementation as one way to satisfy it. Even if we replace the code, people still need to know what behavior they agreed to and how to verify it.

## Decision

Agree on observable behavior before implementation. Express each promise as an independently verifiable [acceptance criterion](../domain/glossary.md#story-writing). The [doer and independent reviewer](../domain/glossary.md#regulated-execution--control) use the same agreed revision throughout an implementation attempt.

Where a capability creates lasting obligations, agree on what must happen to those obligations when the capability is changed, replaced or withdrawn. For example, a store may stop accepting new pickup orders at noon while still letting customers collect orders accepted before noon.

Tests provide evidence against the contract; they do not define it. When a test and the implementation disagree, compare both with the agreed promise. Correct the mismatch rather than weakening the promise to get a pass.

If the intended behavior changes, obtain human agreement on the revised contract separately. Preserve the earlier target and identify which revision each result assessed. Reassess affected promises rather than carrying a pass forward automatically.

## Consequences

- We can compare a replacement with the original against the same promises. It takes time to agree on those promises before coding. If the intended behavior changes, the team may need to rewrite tests and repeat work that already passed review.
- The contract can outlast a particular format. For new behavior use the [story specification](../stories/story_spec.md). A repair can cite an existing promise and regression example; maintenance can identify the scope and behavior to preserve. Requiring a new story for every change would add work without necessarily clarifying the target.
