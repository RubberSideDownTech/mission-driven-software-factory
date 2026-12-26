# DR-0011: The benchmark owns grading semantics; the factory owns measurement integrity

## Context

A benchmark can warn about a setup step and still grade the submission. If the [software factory](../domain/glossary.md#core-loops--architecture) rejects every warning, it adds a rule that other users of the same benchmark need not satisfy. But a score alone cannot tell us whether our equipment changed what was tested.

## Decision

**The chosen benchmark decides how to grade the submission. The factory decides whether it can stand behind the measurement.**

Use the benchmark’s rules for what it accepts, what it tests and how it scores. Do not add a penalty, excuse a failure or discard a valid grade because we would have treated a warning differently.

Verify that we ran the agreed benchmark version and configuration on the intended submission, maintained [isolation](0006-contain-agent-execution-through-infrastructure.md) and retained the evidence needed to support the result. If we cannot establish that, withhold the measurement and report what went wrong or remains unknown. Do not assign the submission a failing grade in its place.

For example, a warning that a project already exists is not by itself a reason to reject a grade. If our environment instead prevented a required test from running, a score from the remaining tests cannot stand in for the agreed measurement.

## Consequences

We can compare results under the benchmark’s own rules, including rules we disagree with. We inherit its limitations and must explain [what its scores support](0008-match-evidence-to-the-decision-and-the-claim.md). Distinguishing a harmless warning from interference by the factory can take additional investigation and leave gaps in the results.
