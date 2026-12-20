# What constraints do coding agents need?

2026-12-16 · While discussing how to integrate the SCB laboratory, the operator confirmed the research question behind this work:

> What is the least restrictive set of constraints under which non-deterministic coding agents can reliably produce, verify and evolve good software?

The number of decision records is not the measure. One rule can severely limit how an agent works, while several decisions might leave it free to choose among many sound approaches.

For example, [independent review](../../decisions/0002-validate-artifacts-at-handoff.md) is a constraint. Using three specialist reviewers is one way to apply it. If one reviewer proved as effective as three, that would tell us something about specialization. It would leave open whether independent review itself helped.

As we gather evidence, ask what failure each constraint is meant to prevent, whether we have observed it, and what happens when we simplify or remove that constraint while keeping the others fixed. Where might two constraints provide the same protection, or only work together?

We still need to define “good” and “reliably” for the work at hand. Look beyond a single passing run: can agents detect defects and adapt the software to later requirements without breaking earlier behavior? Track correctness and maintainability separately from elapsed time, compute and human intervention. Keep safety and human approval boundaries in force.

The [review-loop proposal](../experiments/compose-review-loops.md) asks whether adding implementation review justifies its cost.

## Measure the problem before solving it

The operator wants to start with the problem, before choosing a remedy. For example, before adding another review step, look at completed implementation runs. Which defects escaped existing checks? How often, across how many runs, and what rework did they cause? Count runs without the problem too. If we cannot tell from the traces, record what is unknown rather than treating missing observations as zero defects.

Compare escape rates and rework against this baseline. A reviewer can produce more findings while just as many defects escape.

## What evidence would justify adopting a constraint?

Our December 16 preflight notes describe a check that enforced a 15-minute limit for Daytona. The operator asked whether we were adding constraints faster than we could evaluate them. What loss did this limit prevent, and what would a different limit cost?

Before adopting a constraint, measure the outcome it is meant to improve. A reviewer catching a violation measures enforcement.

For each proposal, ask: **Compared with the simplest safe alternative, what improved, what did it cost, and what would make us decide against adoption?** Look for both failures prevented and useful work delayed. Use the implementation traces to find concrete cases for comparison, not to assume what would have happened without the rule.

**Follow-up · 2026-12-18.** The December 16 private integration review account identified a path-resolution defect and a possible future parser disagreement. Separate observed defects from future risks when counting escapes. A useful first comparison asks which checks would have detected the path error on the same revision.

**2026-12-19 · Recovery note.** See [what the review missed](2026-12-19-review-effectiveness.md).
