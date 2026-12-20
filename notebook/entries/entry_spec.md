# Writing and reviewing lab notebook entries

Help the next person or agent learn from what happened and pick up the work. **Feedback** compares what we observed with what we expected and explains what changed our thinking. **Feedforward** carries that learning into the next decision: what to try, what to hold fixed and what to watch for.

A dated observation or open question can be the whole entry. For a synthesis or handoff, give the reader a way back into the investigation. These are prompts, not required headings:

- **Intent:** What were we trying to learn or decide? What did we deliberately leave out?
- **Feedback:** What happened? Which evidence surprised us, reinforced our view or left the question open?
- **Continuity:** Which earlier work matters? What did we reject, and what did we defer until conditions change?
- **Feedforward:** What is the next useful action, why that one, and what would tell us to change course?

For example, “The run completed; compare the builders next” skips a consequential gap. “The run completed, but the report omitted retry counts. Check that a fresh reader can recover them before comparing cost per attempt” carries the observation into the next check.

Write entries directly in `notebook/entries/`. Keep private evidence outside Git. Identify supporting material without disclosing sensitive paths or contents. Use synthetic fixtures for public examples. Use an [experiment brief](../experiments/experiment_spec.md) to plan a test, not to report its results.

[DR-0007](../../decisions/0007-review-public-changes-before-integration.md) permits bounded private capture without per-item human review. An agent may draft an interpretation, but a human approves it before integration. [DR-0008](../../decisions/0008-match-evidence-to-the-decision-and-the-claim.md) explains why broader claims need stronger evidence.

When revisiting an older entry, preserve what was known at the time. Date later interpretations or link a follow-up. Credit the [learning cycles](../../domain/references.md#lean-experimentation-process-control--organizational-learning) behind this approach: PDCA compares predictions with observations; double-loop learning asks whether to revise an assumption as well as an action.

## Review contract

Apply the rules relevant to the entry’s claims. Assess how accurately the author reports the outcome, including failed experiments. Distinguish linked evidence from evidence you inspected. Screen attachments separately before sharing.

```review-contract
rule: Give the date and enough context to understand what was noticed or what prompted the question. A simple observation or open question needs no method, prediction or conclusion.
rule: For research notes, identify the sources and distinguish what they report from the author’s interpretation.
rule: For a reported experiment, distinguish any prior prediction from later explanations. Describe what was tried, the conditions and inputs needed to interpret it, and what changed or stayed fixed in a comparison.
rule: Report actual outcomes, including contrary or incomplete results. Distinguish a negative result from a trial that never ran or produced no usable measurement.
rule: For material findings, link or identify supporting evidence and explain how to retrace the work or what cannot be recovered. Do not claim verification of unseen evidence.
rule: Separate observations from conclusions. Address contrary evidence. Explain a gap in verification or other uncertainty when it changes the conclusion, its scope or the next action.
rule: For a synthesis or handoff, state the goal or decision at stake and identify deliberate exclusions that affect how the reader should use the entry.
rule: When drawing a lesson, connect it to the observation that changed, reinforced or challenged the earlier view. Compare with a prior expectation when one was recorded. Keep later insights distinguishable from what was known then.
rule: For a synthesis or handoff that builds on prior work, identify or link the relevant records so a reader can retrace the reasoning.
rule: For a synthesis or handoff with continuing work, identify the next action or unresolved decision, why it matters and the observation or condition that would guide what happens next. For material deferrals, distinguish postponed work from rejected options and say when to revisit it or what remains undecided.
rule: Keep credentials, private traces and restricted inputs out of the submitted text.
```
