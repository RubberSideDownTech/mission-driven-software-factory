# What mistake would this evaluation catch?

26 December 2026 · Reading notes and a worked example for Deploy AC-1 as proposed at `9e9a9ca`. No planner or evaluator was run.

**27 December 2026 · Follow-up:** [Operator discovery](../entries/2026-12-27-deployment-discovery.md) changed the proposed outcome to a working installation. The plan-only exercise and its reconstruction comparison are deferred; neither is a deployment gate.

[Our earlier question](2026-12-14-properties-and-counterexamples.md) was whether the same counterexample could clarify a rule with a person and expose a software defect. The [discovery rehearsal](2026-12-26-synthetic-discovery.md) suggests a third use: challenge the evaluation itself. Would it accept a plausible wrong answer?

## What to borrow from John De Goes

The written [Foundations of Quality Software workshop](https://degoes.net/foundations-of-quality-software-2026/) distinguishes techniques by the mistakes they can expose. It uses a polling application and smaller examples, including a seat reservation, not our factory. The right column is our interpretation.

| Workshop technique | What it could tell us here |
|---|---|
| [Example tests](https://degoes.net/foundations-of-quality-software-2026/03-standard-testing/) check particular inputs and expected results. | Can the operator and builder agree which of two superficially similar plans is misleading? |
| [Property tests](https://degoes.net/foundations-of-quality-software-2026/05-property-tests/) check a stated rule over generated inputs and shrink failures. | Does the distinction survive different prices and different missing items? Keep the smallest case that breaks it. A generator that supplies only known prices never tests this risk. |
| [Mutation testing](https://degoes.net/foundations-of-quality-software-2026/04-mutation-testing/) changes code deliberately to see whether tests notice. | Can the checks reject a known wrong implementation while accepting a correct one? A surviving change warrants inspection, not an automatic demand for more tests. |
| [Agent evaluations](https://degoes.net/foundations-of-quality-software-2026/07-evals/) distinguish checking output from looking for signs of a solution. | Could Pi describe a sound plan while ignoring the checkout? Vary the input and independently check the result, not the presence of particular words. |
| [State machines](https://degoes.net/foundations-of-quality-software-2026/08-state-machines/) check sequences of operations against allowed behavior. | Save this for [Deploy AC-7](../../stories/deploy-private-factory-fd425312-a8f9-4600-8fe8-dd4175eb0272.md#ac-7): creation succeeds, the reply is lost, the operator retries. A final count of one could hide creation and deletion of a duplicate. Inspect the history. |

## The arithmetic can be right and the plan wrong

Suppose a fictional service needs only compute and storage. Compute costs 30 credits a month. The following interpretation is **a question for the operator**, not a new acceptance criterion.

| Only fact changed | Sum of known costs | What the operator could safely conclude under this interpretation |
|---|---|---|
| Storage is explicitly free | 30 | The estimate covers both items. |
| No storage price is available | 30 | The estimate is incomplete. Storage still needs a price. |

An assertion about the sum alone accepts both rows even when a planner treats missing prices as zero. A candidate invariant is that a plan must never present a partial estimate as covering every required item. Pair it with the positive case: always refusing to give a complete estimate would also be wrong here.

If the operator confirms this distinction, keep the example with the promise. Derive expectations independently from the input, not from the planner’s own completeness flag. A useful deliberately faulty version would replace missing prices with zero. The evaluator should reject it **for the misleading claim**, not because its text, formatting or process exit changed. Check the operator-facing answer too: an accurate internal result can be lost in Pi’s explanation.

## Where to start

Use the [existing planning exercise](../experiments/roam-deployment-plan.md) before building general infrastructure. A fixed response should fail when a changed machine size has a different independently priced cost. Neither a correct calculation nor a persuasive answer establishes that no infrastructure changed. That requires separate observation outside the agent. Missing observation leaves that claim unverified.

For each agreed promise, retain the reason it matters, one wrong outcome the checks must reject and the evidence for the assessed revision. Use the existing [acceptance examples](../../software/acceptance_test_spec.md) and [independent review](../../decisions/0002-validate-artifacts-at-handoff.md). Under [DR-0004](../../decisions/0004-establish-an-explicit-behavioral-contract.md), a passing evaluation cannot settle what the operator meant. The next decision is whether the operator needs a partial figure, a range or no figure when a required cost is unknown.
