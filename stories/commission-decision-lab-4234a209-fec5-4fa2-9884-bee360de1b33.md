# Run and independently analyze a shared decision contract — 4234a209-fec5-4fa2-9884-bee360de1b33
Status: Complete
Epic: Document experiment instrument
Order: 2
Source: Steward's request to commission the decision-record instrument for configurable, publishable document experiments. Extends the [fixed comparison](compare-document-reviews-d9f74fc9-4da9-4d31-9947-8d03470c6270.md).

## Outcome

As a factory experimenter, I want to run a new decision comparison and give another analyst enough evidence to reproduce the measurements without patching the harness or relying on chat history. After delivery, watch the analyst change a case and reconstruct a result from the archive.

## Acceptance criteria

<a id="ac-1"></a>

### AC-1 — Plan before spending
- [x] **When** I run `node software/document-trials/compare.ts plan software/document-trials/example.json`, **then** I see the contract fingerprint, chosen models, planned trials and call bound without credentials, files created or live calls. Invalid configurations do not start work. Help explains the full sequence.

[Commissioning evidence; offline checks at d5d666c](../notebook/entries/2026-12-22-commission-decision-lab.md#reconstruction): The live scenario began with the offline plan. The example planned one generation and three reviews with a 25-call ceiling. Help and invalid plan tests used no provider.

<a id="ac-2"></a>

### AC-2 — Change the experiment without changing the harness
- [x] **When** I run the same command with `run` instead of `plan`, **then** a private run freezes my chosen numbered Markdown decision spec, inputs, System 2 model selections, reviewer strategies, repetition and repair limits. For each task and repetition the author creates one draft from intent and facts, or the harness uses my supplied draft. Every selected workflow starts from that identical document. Generation is measured once, not per reviewer.

[Commissioning evidence; offline checks at d5d666c](../notebook/entries/2026-12-22-commission-decision-lab.md#reconstruction): One measured generation supplied all three arms. The replay compared all actual inputs, and a separate simulated plan exercised supplied drafts, another rule, two repetitions and different limits.

<a id="ac-3"></a>

### AC-3 — Preserve intent and route corrections
- [x] **When** reviews and revisions run, **then** all participants get the frozen contract, intent and evidence, never an answer key. Jev-only and reasoning-only govern directly. In hybrid, a Jev pass ends review; on a non-pass the independent reasoning review replaces it without seeing the first judgment. Only a governing failure with corrective findings can trigger a revision. An unchanged response stops without another review.

[Commissioning evidence; offline checks at d5d666c](../notebook/entries/2026-12-22-commission-decision-lab.md#reconstruction): The live run completed a direct reasoning rejection, one revision and a fresh pass. Hybrid accepted the initial draft. Simulated escalation and earlier saved comparison tests cover replacement rather than advisory feedback. [Structured follow-up](../notebook/entries/2026-12-22-structured-feedback.md): the three live paths sent one two-edit batch each. The reasoning-only recheck was held because a target was not a current line. The [offline unchanged-response regression](../software/document-trials/trial.test.ts) at d5d666c recorded one author attempt, zero revisions, no second assessment and a non-convergent outcome. At 86e6925 the [fixed CLI walkthrough](../software/document-trials/comparison.feature) also checked this stop on simulated copies of saved trials with budget remaining. At that revision the [offline simulations](../software/document-trials/study.feature) exercised the [structured handoff](authorize-document-edits-60acbfaf-d628-4ac3-83f3-c0a1d9ecf871.md#ac-2) with repair budget left: the CLI retained the rejection and held the whole batch without calling the author. Earlier text-only archives and the later structured run both replayed.

<a id="ac-4"></a>

### AC-4 — Score separately
- [x] **When** I prepare an offline scoring packet and return independently scored answers, **then** the scorer sees the task, contract, evidence and final text without assignments, findings or workflow verdicts. The exact text and task determine the join. Missing scores remain unknown. Reject mismatched, duplicate and incomplete score submissions without overwriting existing scores.

[Commissioning evidence; offline checks at d5d666c](../notebook/entries/2026-12-22-commission-decision-lab.md#reconstruction): The scoring session independently rated both distinct texts in run-Bsi3ob. The self-contained offline CLI scenario refused a wrong run and overwrite, and retained an accepted-but-incorrect result.

<a id="ac-5"></a>

### AC-5 — Reproduce results
- [x] **When** I report and export a run offline, **then** I can distinguish workflow acceptance from independent correctness, count revisions and escalation, trace generation and review measurements by model and recompute the summary from exported measurements. Include failures, interruptions and unstarted arms. Missing measurements are unknown, not free. Flag corrupt evidence; don't present it as complete.

[Commissioning evidence; offline checks at d5d666c](../notebook/entries/2026-12-22-commission-decision-lab.md#reconstruction): The reader replayed the completed run and recomputed the CSV summary. Simulated interrupted generation, interrupted escalation, failed assessment, malformed timing, packet mutation and unsupported verdict checks exercise negative paths. At 86e6925 an [offline regression](../software/document-trials/study.test.ts) stopped after an unusable classifier response. Replay and export retained both calls, no assessment and the later unstarted trial. The interrupted archive could not be sealed.

<a id="ac-6"></a>

### AC-6 — Protect private evidence and existing use
- [x] **When** I inspect the export, **then** it excludes draft prose, prompts, model responses and scorer commentary. Nothing publishes automatically. The fixed comparison and reporting of earlier archives still work.

[Commissioning evidence; offline checks at d5d666c](../notebook/entries/2026-12-22-commission-decision-lab.md#reconstruction): Repeated offline exports matched without private prose. The saved fixed comparison replayed through the original CLI; publication is not authorized.

## Task packet
Target directory: software/document-trials/

See [commissioning brief](../notebook/experiments/commission-decision-lab.md). Decision records only. No automatic publication, code execution by participants or broad study.
