# Implement one task with plain-doer — ace5ea3d-da9d-4c18-bc75-e372868e8e75
Status: Proposed
Epic: Compare SCB runs
Order: 1
Source: The [lab commissioning question](../notebook/experiments/commission-scb-lab.md) requires a single doer as the experimental control, without claiming identical leaderboard conditions.

## Outcome
As a builder I want to give one implementation task to a single [doer](../domain/glossary.md#regulated-execution--control) so I can inspect or reuse the resulting files without retrieving them from a worker. After delivery, ask whether a caller outside the laboratory could use the line unchanged.

## Acceptance criteria
<a id="ac-1"></a>

### AC-1 — Accept a task without a benchmark
- [ ] **When** I select `plain-doer` in the [assembly-line catalog](../software/available-assembly-lines/catalog.json) and invoke its launcher with a private attempt directory containing a [v1 request](fixtures/scb-handoffs/v1.json), **then** Fabro’s built-in doer receives the requirements, supplied assets and optional starting files in a fresh conversation. The line runs one built-in doer per attempt, without adding a reviewer, an external repair loop, requirements refinement or a prescribed source layout. The doer can inspect and test its own work. Neither the task nor the line requires SCB identifiers, a benchmark catalog or grading services.

  The interface is a pair of files in a fresh private directory per attempt. The caller writes `request.json`; the line writes `result.json` there even on a reported failure. Each file contains just its corresponding v1 object, with paths relative to that directory. The caller matches the attempt IDs and can read the result without a live session or an in-memory return value.

  The catalog identifies the line’s executable launcher. The caller passes the attempt directory as its sole argument, for example `./plain-doer/launch ./attempt`. The launcher handles input transfer, invokes the Fabro CLI with the line’s workflow and configuration, collects source and evidence, and publishes the matching result before returning, including on reported failure or timeout. It does not solve the task. The caller needs no SCB runner, harness-specific commands, preparation step or separate collection step. Only the intended inputs cross into the worker. An empty starting directory or `null` means start from scratch. The doer sees the supplied assets at their relative paths, not as authored source. It cannot inspect unrelated caller files or earlier conversations through its workspace or tools.

<a id="ac-2"></a>

### AC-2 — Retrieve the resulting implementation
- [ ] **When** the doer completes, **then** the caller receives a [v1 result](fixtures/scb-handoffs/v1.json) with the same attempt ID, status `completed`, no failure reason, a retrievable snapshot of the resulting source tree and an evidence location. The caller can use the complete tree, including unchanged starting files, after worker disposal without retrieving the supplied assets as authored code.

  Try a non-SCB task: supply a greeting program and a names file as an asset, ask for one greeting per name and inspect the resulting program and unchanged supporting files. Also supply an empty starting directory and ask the doer to create the program.

<a id="ac-3"></a>

### AC-3 — Return evidence even if the doer stops
- [ ] **When** the line fails or reaches its execution limit, **then** the result reports `failed` or `timed_out` respectively, the reason and the attempt’s evidence location. It identifies any safely recoverable final source snapshot, or `null` with a reason if unavailable. Files alone never signal completion.

<a id="ac-4"></a>

### AC-4 — Identify what actually ran
- [ ] **When** I follow an attempt’s evidence location after worker disposal, **then** I can retrieve the exact inputs, effective prompt, workflow and configuration with digests, Fabro version and run ID, tools, environment, limits, elapsed time, execution records and diagnostics. Detailed logging starts with each attempt without an operator flag; partial logs survive interruption. Retained evidence excludes secrets.

  The result’s `evidence` directory contains `attempt.json` as in the [v1 example](fixtures/scb-handoffs/v1.json). Record requested and observed provider, model, effort, billing basis and reported input, output, cached and reasoning token counts per attempt, including retries. Missing observations remain unavailable, not zero or inferred from configuration. The attempt record’s `startingFiles` locates the original starting source tree relative to that record, or is `null` for a fresh start. Operational evidence stays outside the source snapshot.

  In the [v1 evidence examples](fixtures/scb-handoffs/evidence-split.json), common identity, inputs, source, model and configuration, outcome, timing, usage and evidence references can be read without interpreting Fabro fields. Keep Fabro-specific details (including version and native run identity) in separately identified native evidence linked from the attempt record. Keep the common run ID usable independently. Do not require other harnesses to emit Fabro fields.

<a id="ac-5"></a>

### AC-5 — Use the agreed subscription configuration
- [ ] **When** I use the commissioning configuration, **then** the doer uses `openai-codex/gpt-6-sol` at medium effort through the OpenAI subscription. If subscription access is unavailable the line reports failure without falling back to paid API access.

## Task packet
Target directory: software/available-assembly-lines/plain-doer/

Use the `request` and `result` objects in the [shared examples](fixtures/scb-handoffs/v1.json) as separate messages. No laboratory implementation is required for this story.
