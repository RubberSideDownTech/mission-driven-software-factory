# DR-0015: Refine shared domain knowledge from stories

## Context

A [story](../domain/glossary.md#story-writing) can reveal a distinction that matters beyond its immediate outcome. For example, two copies of a file can look identical while only one preserves the author’s choice of changes for the next commit. If every story has to rediscover what people mean by preserving work, two builders can reasonably deliver different results.

## Decision

Stories are a source of domain knowledge. The [domain model](../domain/glossary.md#core-loops--architecture) is the curated, authoritative expression of that knowledge for its domain.

Promote a meaning or rule when the domain expert confirms that it holds beyond the originating case. Preserve the scope, the link to the discovery and any example needed to distinguish competing interpretations. Agents can propose refinements. Neither repetition nor implementation makes a proposal authoritative. Apply the [charter’s approval boundaries](../domain/charter.md#4-artifact-authority-tiers).

Keep the promise a particular operation makes in its [behavioral contract](0004-establish-an-explicit-behavioral-contract.md). If a shared meaning changes what an existing promise would require, resolve the difference explicitly rather than silently changing an earlier agreement.

```mermaid
flowchart TD
    S[Story example] --> E{Does the domain expert confirm a shared meaning?}
    E -->|No| L[Keep it local to the story]
    E -->|Unclear| Q[Keep the question open]
    E -->|Yes| P[Propose a scoped refinement with its source]
    P --> R[Independent review]
    R -->|Passed| A[Human approval of the exact revision]
    A -->|Approved| M[Update the domain model]
```

See [how refinement fits into the development loop](../software/factory-deployment/architecture.md#from-feedback-to-working-software).

## Consequences

A new contributor can look up a current meaning without reconstructing the backlog. In exchange, maintainers must check which promises depend on a changed meaning. Generalizing too early can erase real differences between workflows. Where the evidence supports only a local interpretation, keep it local.
