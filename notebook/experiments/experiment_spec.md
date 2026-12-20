# Writing and reviewing experiment briefs

An [experiment brief](../../domain/glossary.md#discovery--experimentation) names the uncertainty a test should resolve and the decision it informs. Write it before collecting results. Record the outcome in a dated [notebook entry](../entries/).

Write briefs in `notebook/experiments/`. Agents may draft; humans approve. Obtain separate authorization to run the experiment. For each open setting, say when to fix it.

Prefer a question as the title. Link existing protocols rather than repeating them. Choose the [simplest informative test](../../decisions/0003-try-the-simplest-thing-that-could-work.md) and [match the evidence to the claim](../../decisions/0008-match-evidence-to-the-decision-and-the-claim.md).

## Review contract

```review-contract
rule: Name the uncertainty, why it matters now and what choice the evidence could change. Do not present the hypothesis as established practice.
rule: State a prediction and an observable outcome that would count against it. Distinguish a check that the setup works from a test of the hypothesis.
rule: Describe the smallest informative test, what is observed and how. For comparisons, identify the unit, alternatives, intended difference and conditions to hold fixed.
rule: State how positive, adverse and inconclusive results affect the next action. Do not treat missing measurements as observed failures or successes.
rule: Identify guardrails, stopping conditions and any choices that must be fixed before running. Explain which conditions would block the run or change how to interpret the result.
rule: Identify the evidence to retain and where to find it. Match the conclusion to the comparison: one pair can guide the next trial; a general recommendation needs broader evidence. Record results in a notebook entry without rewriting the prediction.
```

Assess the design on its ability to test the prediction. For each finding, identify the missing distinction and how it could mislead a reader.
