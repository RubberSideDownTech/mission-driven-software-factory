# DR-0003: Try the simplest thing that could work

## Context

A working implementation can leave the important question unanswered. For example, to learn whether a grader detects a faulty submission, the useful signal is the expected test failure. A grader crash tells us nothing about the submission.

## Decision

Apply [Ward Cunningham’s question](../domain/references.md#design--problem-framing) to the factory itself as well as the software it produces: what is the simplest approach that could meet the current need or give us the next useful piece of evidence?

Name the observable result that would change what we do next. Choose the least complex approach that can produce that signal while meeting all applicable requirements and guardrails. Add complexity when a requirement or an observation calls for it, not in anticipation of a possible future need.

## Consequences

- We can learn before investing in infrastructure, but may discard the first implementation rather than extend it.
- A failing fixture checks grading behavior quickly. When integrity matters, protect the grade from changes by the submission.
