# DR-0002: Separate doing from reviewing

## Context

Halfway through a two-file rename, the files are expected to disagree. Reviewing every edit would flag a change the [doer](../domain/glossary.md#regulated-execution--control) already knows it has yet to make. Letting the doer sign off on the finished change has the opposite risk: it may never question an assumption it made about what to rename.

We borrow the separation of production from review from Matt Wynne’s [“What Is a Software Factory?”](https://leansoftware.ai/blog/what-is-a-software-factory/) and the Lean Software Lexicon’s [doer–validator loop](https://leansoftware.ai/lexicon/#doer-validator-loop). Our choice is to use the same task spec for both roles and reserve the completion verdict for the reviewer. See [the factory’s source notes](../domain/references.md#agentic-knowledge--open-source-prior-art) for what we adopted from each.

## Decision

Use a doer–reviewer feedback loop for agent-generated software and durable knowledge, including specs themselves. Exploratory conversation and raw observations are not candidates for this review. An interpretation drawn from those observations is. The [shared spec](../spec_spec.md#one-contract-for-both-roles) defines correctness for both the doer and the [reviewer](../domain/glossary.md#regulated-execution--control). The doer produces a candidate, may check its own work against the spec, and hands it off as **ready for review**. It cannot declare its own work done.

After handoff, an independent reviewer assesses the submitted artifact against the same version of the spec the doer used. Each artifact’s spec defines what to assess and what evidence counts. The verdicts mean the same thing for every artifact type, regardless of who performs the review.

| Result | What happens next |
| --- | --- |
| **PASSED** — the candidate meets the spec | Record the verdict without revision feedback. |
| **FAILED** — the candidate misses a requirement | For each correction, cite the requirement, point to the mismatch and state what must change. The doer revises and resubmits. |
| **Incomplete** — two plausible readings would yield different verdicts | Name the case and ask which reading is intended. |
| **Incomplete** — a required check could not run or returned no usable answer | Correct the review setup and retry the same candidate. |

Only PASSED and FAILED are verdicts. For an incomplete review, resolve the blocker and reassess.

### When human feedback challenges a pass

A pass establishes conformity to the reviewed contract, not fitness for human intent. If the reviewer missed an existing requirement, investigate the review and its inputs. If the contract omitted an enduring expectation, refine it with the human and reassess affected artifacts under the revised contract. Return mismatches to the doer for correction and independent review. Preserve the earlier verdict against its original versions.

## Consequences

- An independent reviewer can catch an assumption the doer missed, at the cost of a separate review pass and possible rework.
- Revising one spec can prevent repeated corrections, but it may require reviewing previously passing work again. For example, checking a story against its intended purpose requires both a comparison rule and access to that purpose.
- Clear specs reduce the need for human interpretation. Follow the [charter](../domain/charter.md) for approval.
