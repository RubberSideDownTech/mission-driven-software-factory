# Distinguish an SCB experiment’s targets from its limits — c9cb5a9b-2ac2-4f0a-a4d2-e8f75a9c293d
Status: In progress
Source: During SCB hardening the operator asked to keep useful observations when an experiment misses a target without exceeding authorized resources.

## Outcome
As a factory experimenter I want to compare actual elapsed time with the time I expected, separately from the limits on resource use, so I can tell a slow result from an experiment that had to stop. After commissioning, ask a fresh analyst which observations they would compare and what, if anything, cut a run short.

## Acceptance criteria
<a id="ac-1"></a>

### AC-1 — See and set targets and limits
- [ ] **When** I use `scb run --help`, **then** I can find the defaults, units, allowed values and how to override the time settings before a [Fabro experiment](run-scb-through-fabro-5e67344e-74b3-4d7a-941e-dd25882b849e.md#ac-2). Help starts no work. It distinguishes experimental time targets from hard time limits on implementation per checkpoint, evaluation and scoring per checkpoint, operational overhead and the whole run. It explains which resource and safety controls the operator must verify separately.

<a id="ac-2"></a>

### AC-2 — Freeze the settings
- [ ] **Given** an authorized experiment, **when** I start `scb run --problem cfgpipe --assembly-line plain-doer --output ./trial`, **then** the lab shows and records the effective targets and hard limits before dispatch. Each supplied setting overrides only its own default. After completion or interruption an analyst can read each declared default (or its absence), effective value and whether it was overridden from `./trial/problem-run.json` without the operator’s environment. Changing a target never changes a hard limit or grants permission to spend.

<a id="ac-3"></a>

### AC-3 — Reject an unresolved limit
- [ ] **When** a required hard limit has neither a setting nor a declared default, or a supplied setting is invalid, **then** the lab identifies that setting, exits unsuccessfully and starts no worker. A malformed override does not silently select a default.

<a id="ac-4"></a>

### AC-4 — Keep measuring past a target
- [ ] **Given** permission and sufficient resources to continue, **when** a time target is reached, **then** the lab neither stops nor shortens work because of that target. It retains actual elapsed time and the deviation from the target, preserves the native result and continues to the next eligible checkpoint. Missing a target alone never changes the benchmark verdict or makes a measurement unavailable.

  For example, with 20 minutes until the run’s target, a 30-minute evaluation window and ample authorized time, a 25-minute evaluation can finish. The run is already five minutes over target. That observation is not an evaluation timeout.

<a id="ac-5"></a>

### AC-5 — Respect hard limits
- [ ] **When** the experiment runs, **then** the selected hard limits apply to every checkpoint, including diagnostic grading. Startup, transfer, collection and disposal have bounded allowances distinct from doer and evaluation time. The overall hard limit constrains work across checkpoints. Never start or continue work beyond authorized limits, sacrifice required cleanup or bypass a safety stop to collect another observation. Follow the [stop and evidence rules](evaluate-one-scb-problem-with-fabro-a78ab8d1-935f-4157-8f1a-e9b2b096e3e4.md#ac-13). A hard stop is not a test failure. Preserve native SCB test limits and scoring.

<a id="ac-6"></a>

### AC-6 — Account for the entire plan
- [ ] **When** the experiment finishes or stops, **then** the retained run accounts for each planned checkpoint. An analyst can distinguish completed work, diagnostic results, interrupted work and stages never attempted, identify the stop reason and compare actual observed times with the original targets and applicable hard limits. Identify any shortened window and why. Unobserved durations and results remain unknown, not zero. Do not invent a submission or advance without the [required graded source](evaluate-one-scb-problem-with-fabro-a78ab8d1-935f-4157-8f1a-e9b2b096e3e4.md#ac-5).

<a id="ac-7"></a>

### AC-7 — Keep experiment settings local
- [ ] **When** I invoke [plain-doer independently](implement-with-plain-doer-ace5ea3d-da9d-4c18-bc75-e372868e8e75.md#ac-1) without choosing a doer limit, **then** the doer still has five minutes and needs no SCB settings, even after an experiment selected a different budget.

## Task packet
Target directory: software/scb-problem/

Scope: time settings for isolated whole-problem experiments with the supported Fabro deployment. Single-stage commands, readiness probes and controlled offline exercises are not whole-problem experiments. A controller deadline is not proof of worker removal or enforcement of a provider spending cap. Live checks need separate authorization.
