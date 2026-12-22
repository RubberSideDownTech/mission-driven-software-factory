# Send only explicit document edits to the author — 60acbfaf-d628-4ac3-83f3-c0a1d9ecf871
Status: Complete
Epic: Document experiment instrument
Order: 3
Source: Steward agreement to structure reviewer feedback after the [repair routing walkthrough](commission-decision-lab-4234a209-fec5-4fa2-9884-bee360de1b33.md#ac-3).

## Outcome

As a lab operator I want to distinguish a request to change the current draft from an observation without interpreting English phrases, so that I can tell why another model call was authorized. After delivery, check whether the operator can explain a held review without reading the conversation.

## Acceptance criteria

<a id="ac-1"></a>

### AC-1 — Deliver the governing batch
- [x] **Given** a governing Jev or reasoning failure with repair budget, **When** every finding cites a current requirement and supplies evidence, a requested outcome and an explicit add, remove or replace operation targeting one exact, unique nonblank line of the current draft, **then** the author receives all those findings together in one call with the same evidence and contract. The wording of the explanation does not determine whether to call the author.

[Evidence for candidate 70954f02](../notebook/entries/2026-12-22-structured-feedback.md#evidence-and-next-use): The live archive replay (run-Cf2V7O) verified both governing findings reached the author together. In the [offline fixed CLI simulations](../software/document-trials/study.feature), R2 and R7 each triggered one actual revision with simulated models despite being wrong. The report preserved both acceptance and an independently supplied incorrect score. This proves the routing test does not silently override a valid request.

<a id="ac-2"></a>

### AC-2 — Hold an invalid batch
- [x] **Given** a governing rejection, **When** even one finding lacks a valid operation or cites an unknown requirement, a stale target, a blank line or an ambiguous line, **then** the record retains the rejection and reason for the hold, reports the trial incomplete and makes no author call for that batch. Other arms may continue. An imperative sentence alone never authorizes repair.

[Evidence for candidate 70954f02](../notebook/entries/2026-12-22-structured-feedback.md#evidence-and-next-use): The [simulated CLI check](../software/document-trials/study.steps.cjs) retained FAILED, recorded the stale-target blocker and showed no author request despite available budget. The [simulated reasoning adapter](../software/document-trials/study.test.ts) held an unknown ID and let the next arm proceed, demonstrating batch isolation.

<a id="ac-3"></a>

### AC-3 — Replay the protocol that ran
- [x] **When** I replay a trial, **then** I can check the governing batch against what the author actually received or see why it was held. Existing text-only archives remain readable under their original protocol. Replaying a run does not request new edits.

[Evidence for candidate 70954f02](../notebook/entries/2026-12-22-structured-feedback.md#evidence-and-next-use): Offline replay of prior live archives run-Bsi3ob and run-Cf2V7O preserved their respective text and structured protocols. The [simulated historical cases](../software/document-trials/study.steps.cjs) preserved both old holds, allowed a genuine heading correction, and rejected the wrong policy in both directions. [Payload tampering](../software/document-trials/trial.test.ts) was rejected even with the correct draft, so the submitted batch matters.

## Task packet
Target directory: software/document-trials/

See [structured feedback evidence](../notebook/entries/2026-12-22-structured-feedback.md). This change concerns the lab, not the outside advisory commands. Independent scoring still assesses whether the requested change was warranted.
