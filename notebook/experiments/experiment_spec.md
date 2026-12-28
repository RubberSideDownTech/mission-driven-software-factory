# Writing and reviewing experiment briefs

An [experiment brief](../../domain/glossary.md#discovery--experimentation) names the uncertainty a test should resolve and the decision it informs. Write it before collecting results. Record the outcome in a dated [notebook entry](../entries/).

Write briefs in `notebook/experiments/`. For each open setting, say when to fix it.

An agent that understands what the human wants to learn may design and run an isolated experiment within existing permissions and limits. No separate approval of the draft or run is needed. If two plausible goals would lead to different tests or decisions, ask which one matters. If the test needs more authority, choose a smaller informative test or request the missing permission.

For example, to learn whether a client distinguishes refusal from a lost reply, an agent can try both against an isolated simulator. That goal does not authorize a real deployment. The [charter](../../domain/charter.md#4-artifact-authority-tiers) still requires human approval before a proposal becomes canonical or affects real users or workflows.

Prefer a question as the title. Link existing protocols rather than repeating them. Choose the [simplest informative test](../../decisions/0003-try-the-simplest-thing-that-could-work.md) and [match the evidence to the claim](../../decisions/0008-match-evidence-to-the-decision-and-the-claim.md).

## Review contract

```review-contract
rule: Name the uncertainty the human wants to resolve, why it matters now and what choice the evidence could change. Do not present the hypothesis as established practice.
rule: State a prediction and an observable outcome that would count against it. Distinguish a check that the setup works from a test of the hypothesis.
rule: Describe the smallest informative test, what is observed and how. For comparisons, identify the unit, alternatives, intended difference and conditions to hold fixed.
rule: State how positive, adverse and inconclusive results affect the next action. Do not treat missing measurements as observed failures or successes.
rule: Identify guardrails, stopping conditions and any choices that must be fixed before running. Explain which conditions would block the run or change how to interpret the result.
rule: Identify the evidence to retain and where to find it. Match the conclusion to the comparison: one pair can guide the next trial; a general recommendation needs broader evidence. Record results in a notebook entry without rewriting the prediction.
```

Assess the design on its ability to test the prediction. For each finding, identify the missing distinction and how it could mislead a reader.
