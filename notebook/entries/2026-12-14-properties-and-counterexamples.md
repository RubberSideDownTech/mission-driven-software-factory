# Can the same property help us question an expert and test existing software?

2026-12-14 · Discussion prompted by Geoffrey Huntley’s [Automatically verifying software via loops of agony](https://ghuntley.com/agony/).

Huntley describes mining existing code for candidate properties, then searching for inputs and events that violate them. He also points out how hard it is for a model to infer what matters in a domain. Matt Wynne’s [Example Mapping](https://cucumber.io/blog/bdd/example-mapping-introduction/) separates rules, concrete examples and unanswered questions in a story conversation. What if we used counterexamples in both directions?

## Ask the expert where the rule breaks

Start with a familiar case, propose a general rule, then change one fact. For example, consider this deliberately overbroad rule: *A failed checkpoint stops the run.* Ask: **The grader returned a valid verdict saying the submission failed a test. Should the run stop? What if the grader never returned a verdict?**

Our controller design illustrates two meanings of “failed”. Preserve three things:

- **Property:** A failed submission and an evaluation with no valid verdict must remain distinguishable.
- **Evaluation criteria:** For this controller, observe the recorded outcome and whether another checkpoint starts. With a checkpoint remaining and no other stop condition, a valid failing grade is recorded and execution continues. Without a valid verdict, execution stops.
- **Examples and counterexamples:** A test failure followed by the next checkpoint is legitimate. A grader timeout with no verdict followed by the next checkpoint violates the rule. Stopping solely because a test failed also violates it.

## Ask the software where the rule breaks

Property-based testing could vary the number of checkpoints, the position of an interruption and the sequence of verdicts. A useful finding would be a short, replayable sequence where the observed behaviour contradicts the agreed expectation. The same question could reach a UI: after reconnecting, does the operator see a failed submission when no evaluation completed?

A rule inferred from existing code might simply describe an existing bug. Before repairing anything, compare the smallest failing case with the expert’s examples. Is the software wrong, did the evaluator misread the outcome, or did we miss a legitimate exception? The last question belongs back in the domain conversation.

## What remains open

Could these distinctions expose missing acceptance criteria before implementation and survive a [regeneration](2026-12-14-stories-and-regeneration.md) afterward? The expert’s criteria and examples could also help assess an agent doing the evaluation where a deterministic check is insufficient. Both uses and the generated tests remain open experiments.

**Follow-up · 2026-12-18.** For the next change to the controller, give a fresh reader two cases with the same submission: a valid failing grade and an interrupted evaluation. If the reader predicts the same next step for both, check whether the [current behavior description](2026-12-14-stories-as-deltas.md) lost the distinction.

**2026-12-19 · Recovery note.** For current behavior, see the [CLI](../../software/scb-problem/README.md).
