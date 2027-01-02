# Do we need a prototype before we deliver?

2026-12-31 · **No. Start with what we don’t know.** In a discussion about building the factory with its own tools, we distinguished two reasons to construct software. They can alternate within one change. This is guidance for applying [DR-0009](../../decisions/0009-optimize-for-validated-learning.md), not a new gate.

- **Explore** when we don’t know what someone needs to do or whether a change would help. Agree on the question, the observation that could change our minds and the limits of the trial. A conversation, a counterexample or an isolated simulation may answer it more cheaply or safely than working software.
- **Deliver** when we know what behavior is owed and can check it. A regression against an agreed promise can go straight to repair. If two plausible interpretations would lead to different actions, take that case back to the expert. Don’t silently choose one while writing the tests.

## One example from the factory

In the [grading interview](2026-12-28-domain-interview.md#two-ways-our-questions-were-wrong), the operator added an option we had missed: grade the same submission again. Adding a button would let us explore that choice. It wouldn’t establish a retry policy. A person pressing a button and an agent requesting another evaluation both need to distinguish regrading from rewriting the submission. Neither needs the other’s interface. See [DR-0010](../../decisions/0010-define-abstractions-by-what-their-users-rely-on.md).

One way to test that distinction is to [separate decisions from effects](2026-12-18-decisions-actions-and-feedback.md). A rule could propose another grading attempt for a specific submission. A simulation could show the proposal without starting anything. An authorized executor would have to report separately what actually happened. The proposal is not a receipt. This example neither changes the grading contract nor selects an effects library.

## What carries into delivery?

A characterization test records **what the prototype does**. Keep an example as an acceptance test only after agreeing **what the software should do**, including a case that would expose the wrong behavior. We can replace the prototype or keep it; either path needs the [agreed contract](../../decisions/0004-establish-an-explicit-behavioral-contract.md) and [independent review](../../decisions/0002-validate-artifacts-at-handoff.md).

**Did it help?** Observe the next real task. For example, can an operator tell whether the original submission was graded again without asking the builder? Passing the tests alone cannot answer that. We haven’t measured whether faster prototyping saves expert time.
