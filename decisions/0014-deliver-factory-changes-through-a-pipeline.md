# DR-0014: Deliver factory changes through a pipeline

## Context

An operator can review a proposed [factory release](../domain/glossary.md#core-loops--architecture) and still install a different combination of software. For example, two changes might each work with yesterday’s version of the other component but fail together. Asking the operator to assemble a release by hand leaves that mismatch for the running system to discover.

## Decision

Use a [delivery pipeline](../domain/glossary.md#core-loops--architecture) for initial deployment, [mission workspace](../domain/glossary.md#core-loops--architecture) enrollment and updates to a [factory installation](../domain/glossary.md#core-loops--architecture). Make the exact proposed change reproducible, assess it before use and carry that same change through authorization, application and verification. Operator and agent requests enter this path rather than offering another way to apply changes.

Use [continuous delivery](../domain/glossary.md#core-loops--architecture) with an explicit operator decision for each deployment. Following [Fowler’s distinction](../domain/references.md#delivery-and-field-feedback), readiness is not permission to deploy. This gives us a foundation for [continuous deployment](../domain/glossary.md#core-loops--architecture) without authorizing it. A change to the pipeline itself must face the rules already in force, not rules supplied by the candidate.

## Consequences

A later operator can trace what ran back to what was tested, including when only one component changed. In exchange we must maintain the pipeline and protect its evidence and authority. If it cannot establish what passed, even an urgent upgrade must wait. [Independent review](0002-validate-artifacts-at-handoff.md), [infrastructure containment](0006-contain-agent-execution-through-infrastructure.md) and [approval for integration](0007-review-public-changes-before-integration.md) still apply. None alone ensures the reviewed change is what reaches an installation.
