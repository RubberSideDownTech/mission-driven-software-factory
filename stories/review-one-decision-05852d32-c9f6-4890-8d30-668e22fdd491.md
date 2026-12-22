# Correct a decision in one review cycle — 05852d32-c9f6-4890-8d30-668e22fdd491
Status: In progress
Source: Factory steward’s shared-contract discussion and the [supervised repair](../notebook/entries/2026-12-22-contract-loop.md).

## Outcome

As the steward, I want one review that identifies the demonstrated problems with a decision so I can have the author correct them together rather than discover one per round. After delivery, observe whether a fresh author can act on the report without asking for a second diagnosis.

## Acceptance criteria

<a id="ac-1"></a>

### AC-1 — Share the contract
- [ ] **When** I submit a decision through the existing Pi review workflow, **then** I can trace the assessment to the record, one revision of the human-readable requirements and the supplied evidence, including peer records without treating their presence as approval. A changed requirement applies to both roles without rewriting a prompt.

<a id="ac-2"></a>

### AC-2 — Report the complete correction
- [ ] **Given** one or more violations, **when** I inspect the review, **then** one FAILED judgment returns all demonstrated violations together, each with a requirement, supporting location or identified omission and actionable correction. A repeated commitment and a replaceable implementation detail require different explanations.

<a id="ac-3"></a>

### AC-3 — Do not enforce preferences
- [ ] **When** the record conforms despite an optional improvement, **then** the result is PASSED without revision feedback.

<a id="ac-4"></a>

### AC-4 — Distinguish an unassessable record
- [ ] **When** required evidence or a usable evaluation is unavailable or a material ambiguity changes the verdict, **then** the review is incomplete with the blocker identified, not a pass or an instruction to rewrite the artifact.

<a id="ac-5"></a>

### AC-5 — Change evaluator without changing meaning
- [ ] **When** I select another supported evaluator for the same decision, **then** it receives the same contract and evidence and returns the same form of judgment without changing the doer. Start with Jev. Do not silently spend on another service.

<a id="ac-6"></a>

### AC-6 — Close the loop
- [ ] **Given** a multi-defect review, **when** the doer uses that feedback for one revision, **then** a fresh review of the corrected decision can pass against the same requirements and evidence without changing unrelated commitments.

## Task packet
Target directory: software/artifact-review/

See the [evaluation plan](../notebook/experiments/decision-evaluator.md). The existing automatic hook and manual Pi command are advisory. Independent handoff remains separate.
