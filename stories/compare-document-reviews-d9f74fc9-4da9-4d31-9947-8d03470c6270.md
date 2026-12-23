# Reconstruct three document review workflows — d9f74fc9-4da9-4d31-9947-8d03470c6270
Status: In progress
Epic: Document experiment instrument
Order: 1
Source: Steward's request to compare the economics of validating decision records with one shared specification, WP1–3.

## Outcome

As a factory experimenter I want to trace the cost and outcome of the same document task under three reviewers so I can decide whether a cheaper first review actually saves work. After delivery, ask another analyst to explain a rejection and recompute its costs from the archive alone.

## Acceptance criteria

<a id="ac-1"></a>

### AC-1 — Start safely
- [x] **When** I run `node software/document-trials/compare.ts --help`, **then** it succeeds without credentials, calls or files and explains the purpose, a concrete run, requirements, outputs, offline inspection and exit codes.

[Evidence, live candidate 943b4f06](../notebook/entries/2026-12-22-compare-decision-workflows.md#reconstruct-and-decide): Help ran in an empty home without creating an archive. The offline walkthrough checked invocation, prerequisites and exit guidance.

<a id="ac-2"></a>

### AC-2 — Compare matched inputs
- [x] **When** I run `node software/document-trials/compare.ts run` within authorized subscriptions, **then** I get a private archive accounting for six trials: a conforming and a defective decision each submitted to Jev only, reasoning only and Jev with reasoning on a non-pass. Each starts with the same draft per case and uses the same frozen specification and evidence across roles, without giving agents the answer key.

[Evidence, live candidate 943b4f06](../notebook/entries/2026-12-22-compare-decision-workflows.md#reconstruct-and-decide): The live acceptance command created all six private trials. Replaying them matched both the actual submitted inputs and the starting packet hashes across workflows.

<a id="ac-3"></a>

### AC-3 — Trace routing and repair
- [ ] **When** I follow a trial, **then** I can see which judgment governed each round, whether the hybrid escalated, what was revised in response to the actual findings and what fresh assessment followed, up to three corrections. A hybrid pass goes straight through. Only a demonstrated failure triggers repair.

[Evidence, live candidate 943b4f06](../notebook/entries/2026-12-22-compare-decision-workflows.md#reconstruct-and-decide): The offline walkthrough traced governing judgments to the author and fresh reviewer. Simulations checked overturning a rejection and the three-repair stop. The hybrid replay demonstrated the governing rule in the commissioning plan: Luna’s independent judgment replaces Jev’s non-pass. In the overturned-rejection example, Luna passed the draft and no author ran. The [follow-up contract](commission-decision-lab-4234a209-fec5-4fa2-9884-bee360de1b33.md#ac-3) explicitly makes the fresh reasoning judgment decisive. For new runs, [structured edit authorization](authorize-document-edits-60acbfaf-d628-4ac3-83f3-c0a1d9ecf871.md#ac-1) replaces the historical R2/R7 holds. At d5d666c the offline CLI tests replayed the recorded outcomes and simulated valid but mistaken edits reaching the author. This demonstrates the later observation policy, not that the reviewer proved the violation before repair. The governing role is settled. The original “Only a demonstrated failure” condition remains unchecked: the steward chose to observe even mistaken edits. Keep this history and ask whether to retire the earlier restriction rather than reintroducing a veto.

<a id="ac-4"></a>

### AC-4 — Account for work
- [x] **When** I inspect the retained events, **then** each model call is attributed to the trial, round, stage and model with elapsed time and available usage, including diagnostic calls and unsuccessful work. Missing measurements are unknown, not zero or implied financial charges.

[Evidence, live candidate 943b4f06](../notebook/entries/2026-12-22-compare-decision-workflows.md#reconstruct-and-decide): The walkthrough recomputed call counts, measured usage and timing by model. Simulations distinguished unknown measurements from zero and retained interrupted work.

<a id="ac-5"></a>

### AC-5 — Reconstruct without the session
- [x] **Given** a saved archive, **When** I run `node software/document-trials/compare.ts report RUN_ID` with its reported identifier, **then** I can reproduce the measured totals without model access, see accepted drafts separately from correctness checks and distinguish non-convergence, incomplete judgment, interruption and a planned trial that never started.

[Evidence, live candidate 943b4f06](../notebook/entries/2026-12-22-compare-decision-workflows.md#reconstruct-and-decide): Offline replay reproduced the measurements. Third-run replay exposed an accepted but incorrect document. A torn journal copy and simulations distinguished interrupted, unstarted, incomplete and non-convergent work.

## Task packet
Target directory: software/document-trials/

Use the [commissioning protocol](../notebook/experiments/compare-decision-workflows.md). Test synthetic documents, not software submissions. The larger study and public release are separate decisions.
