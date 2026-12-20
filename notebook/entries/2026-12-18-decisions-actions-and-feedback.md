# Can one level’s action be another level’s feedback loop?

2026-12-18 · Comparing [event-driven coordination](2026-12-17-event-driven-software-factory.md) with [functional core, imperative shell](../../software/architecture_spec.md) led us to ask whether the same pattern extends to the domain the software serves.

**Hypothesis:** People and systems observe what happened, decide what to do, act and use the result to reconsider the next action. What looks like one action from outside can contain several rounds of work inside.

Consider a referral service. The team wants more people to receive help. It observes abandoned forms and commissions an investigation. The factory selects a change to try. A [story](../../domain/glossary.md#story-writing) goes through implementation, independent review and correction. Inside a component, a function decides which fields need attention and the interface shows the user what to fix.

Each level needs its own evidence. Passing review tells us about the implementation. A completed form tells us about submission. To learn whether people received help, look beyond the form. Software can both change the experience and help us observe it.

**Where the analogy ends:** A pure function can make one decision without running a feedback loop. The loop closes only when someone or something uses the result.

## What we want to learn next

**Goal:** Find out what improves the story → implementation loop. Use SlopCodeBench (SCB) to observe how well a builder meets changing requirements while preserving earlier behavior. Candidate comparisons include architectural guidance, the context supplied to the builder and how review findings reach it.

**First, check the lab.** In the December 17 private trial an analyst reconstructed scores but needed separate records to establish retry count and billing basis. Walk through the lab with the operator, clean up friction and check what a fresh reader can reconstruct.

**Hold fixed:** Security, [credential isolation](../../decisions/0006-contain-agent-execution-through-infrastructure.md), human approval boundaries and the agreed behavior apply to every variant.

**Open question:** Does giving builders explicit functional core, imperative shell (FCIS) guidance help, hurt or make little difference as requirements change? In SCB, compare later checkpoint results and regressions under the same tasks, grader and budget. That tests the guidance; builders may use FCIS even without a prompt. The factory’s own architecture spec stays in force.

**Separate question:** Who owes a result when an implementation is submitted? The line needs to request a review. Someone studying revision rates could independently observe the submission event. Trace who waits for a response and who can proceed independently.

## What we’re leaving open

* **Architecture:** Keep the current spec while we gather evidence about guidance. Return to [EventStorming](2026-12-17-evidence-assisted-eventstorming.md) and coordination choices after more implementation trials expose real handoffs.
* **Infrastructure:** Revisit Pi Durable, Cloudflare and sandbox alternatives when a concrete coordination or execution problem warrants a comparison.

## Sources to return to

| Question | What to read and what it contributes |
|---|---|
| How do we separate decisions from effects? | Gary Bernhardt’s [Boundaries](https://www.destroyallsoftware.com/talks/boundaries) and [Functional Core, Imperative Shell](https://www.destroyallsoftware.com/screencasts/catalog/functional-core-imperative-shell); Arham Jain’s [Google testing example](https://testing.googleblog.com/2025/10/simplify-your-code-functional-core.html) shows how to test logic apart from I/O. |
| How can a decision describe work? | [The Elm Architecture](https://guide.elm-lang.org/architecture/) and [Commands and Subscriptions](https://guide.elm-lang.org/effects/) separate updates from effects. [Temporal’s TypeScript walkthrough](https://docs.temporal.io/encyclopedia/event-history/event-history-typescript) shows why replay needs deterministic commands. Replay and pure functions are different guarantees. |
| When do events help? | [DDD Crew](https://ddd-crew.github.io/eventstorming-glossary-cheat-sheet/) distinguishes events, policies and commands. [Martin Fowler](https://martinfowler.com/articles/201701-event-driven.html) explains hidden control flow and commands disguised as notifications. [Microsoft’s architecture guide](https://learn.microsoft.com/en-us/azure/architecture/guide/architecture-styles/event-driven) contrasts independent consumers with simple request–response. |
| What goes wrong? | [Laigner et al., published study](https://dl.acm.org/doi/10.1145/3776581) ([open preprint](https://arxiv.org/abs/2408.00440)) report developer difficulties tracing, ordering and evolving events in microservices. |
| What closes a loop? | Åström and Murray’s [Feedback Systems](https://www.cds.caltech.edu/~murray/books/AM08/pdf/am08-complete_22Feb09.pdf) connects observation to control. Boyd’s [OODA](https://slightlyeastofnew.com/wp-content/uploads/2010/03/essence_of_winning_losing.pdf) adds interpretation; [Argyris](https://hbr.org/1977/09/double-loop-learning-in-organizations) asks when to revisit the governing assumptions. |
| How do we learn from a change? | [Improvement Kata](https://websites.umich.edu/~mrother/KATA_Files/Improvement_Kata.pdf), [PDCA](https://www.lean.org/lexicon-terms/pdca/) and [Build–Measure–Learn](https://theleanstartup.com/principles) connect a target or prediction to observed results. |
| How does this apply here? | [Wynne’s assembly line](https://leansoftware.ai/blog/what-is-a-software-factory/), the [doer–validator loop](https://leansoftware.ai/lexicon/#doer-validator-loop) and [Böckeler on harnesses](https://martinfowler.com/articles/harness-engineering.html) inform production and feedback. |

**2026-12-19 · Recovery note.** See [what the trial left open](2026-12-19-steel-thread.md).
