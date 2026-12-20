# Run and measure a SlopCodeBench problem — a78ab8d1-935f-4157-8f1a-e9b2b096e3e4
Status: Proposed
Epic: Compare SCB runs
Order: 2
Source: The [lab commissioning question](../notebook/experiments/commission-scb-lab.md) requires independent implementation and evaluation plus one whole-problem run.

## Outcome
As a laboratory operator I want to run a problem one checkpoint at a time or end to end so I can hand off reproducible measurements without keeping workers alive. After delivery, observe whether the operator can investigate a questionable grade without another implementation attempt.

## Acceptance criteria
<a id="ac-1"></a>

### AC-1 — Discover the laboratory commands
- [ ] **When** I run `scb --help` or append `--help` to any subcommand below, **then** it exits successfully without starting work. Top-level help lists the commands, including [analysis](read-one-scb-trial-for-comparison-a317e417-5226-47ae-bd6e-f257804c82ac.md#ac-1). Each subcommand explains its purpose and required inputs and shows its example. Implementation and run help point to the [assembly-line catalog](../software/available-assembly-lines/catalog.json).

  - List supported problems: `scb problems`
  - Produce one implementation: `scb implement --problem eve_jump_planner --checkpoint 1 --assembly-line plain-doer --source ./empty --output ./cp1`
  - Grade supplied source: `scb evaluate --problem eve_jump_planner --checkpoint 1 --source ./cp1/source --output ./grade1`
  - Conduct a whole experiment: `scb run --problem eve_jump_planner --assembly-line plain-doer --output ./trial`

<a id="ac-2"></a>

### AC-2 — Grade supplied files without launching a doer
- [ ] **Given** a readable source directory, **when** I run `scb evaluate --problem eve_jump_planner --checkpoint 1 --source ./cp1/source --output ./grade1`, **then** the lab applies the pinned upstream SCB evaluation and scoring rules to those files at checkpoint 1 alone and retains measurements and evidence under `./grade1`. No manifest, producer credentials or implementation history are required from the operator. No assembly line or later checkpoint starts.

  The same files and target receive the same tests whether the source came from a person, a retained archive or another tool. A submission that fails every test still has a valid evaluation if grading completed. With `--checkpoint 2` and a fresh output, grade that same code against checkpoint 2 even if written for checkpoint 1. Record the requested target and actual graded files, not a guess about their origin. Missing target information or an unavailable snapshot is not a failing grade.

<a id="ac-3"></a>

### AC-3 — Supply the same evaluator from an assembly line
- [ ] **When** I run `scb run --problem eve_jump_planner --assembly-line plain-doer --output ./trial`, **then** the lab processes all three checkpoints in catalog order unless a stop condition below applies. It starts with empty source, uses only the named line and retains the experiment under `./trial`. At each checkpoint it invokes the selected line’s catalog-listed launcher. It supplies each current statement with entrypoint placeholders resolved, declared assets at their configured paths and the starting source to the [selected line](implement-with-plain-doer-ace5ea3d-da9d-4c18-bc75-e372868e8e75.md#ac-1). It grades the [returned snapshot](implement-with-plain-doer-ace5ea3d-da9d-4c18-bc75-e372868e8e75.md#ac-2) using the same target and submission contract as AC-2. Changing supported problem or compatible line IDs requires no workflow edits.

  For either implementation mode the lab writes [request.json](implement-with-plain-doer-ace5ea3d-da9d-4c18-bc75-e372868e8e75.md#ac-1) in a fresh private attempt directory, passes that directory as the launcher’s sole argument and reads the matching `result.json` after it returns. The line owns its execution harness and file transfer. A compatible line using a different harness requires no change to the lab. For grading, the lab pairs the snapshot with the target and pinned catalog revision as in the [v1 submission](fixtures/scb-handoffs/v1.json). The line never needs the submission manifest. The lab supplies all four compressed CSVs under `sde/` for this problem. They are not authored source for grading or quality measurement. The line, not the runner, supplies the model configuration. The commissioning run holds the agreed catalog, grader, scorer, model and effort settings fixed. If they change, the lab records the deviation, stops and reports an operational failure rather than continuing under different conditions. The lab does not rewrite requirements or impose source layout restrictions.

<a id="ac-4"></a>

### AC-4 — Distinguish a verdict from partial results
- [ ] **When** evaluation ends, **then** the retained record identifies whether a valid verdict was produced and preserves the collection identity, expected test counts when known, categories, individual outcomes, reports and diagnostics emitted by SCB. Detailed logging starts with evaluation without an operator flag. Partial output survives interruption, unknown counts differ from zero and retained logs exclude secrets.

<a id="ac-5"></a>

### AC-5 — Continue from the evaluated implementation
- [ ] **Given** a completed implementation, remaining checkpoints and permission to continue within the limits, **when** SCB returns a valid verdict, **then** the only state carried into the next checkpoint is the exact graded source tree, byte for byte, even if no tests passed. The lab never retries a solve to improve a grade.

<a id="ac-6"></a>

### AC-6 — Grade available work for diagnosis, then stop
- [ ] **When** the line in `scb run` [ends in failure](implement-with-plain-doer-ace5ea3d-da9d-4c18-bc75-e372868e8e75.md#ac-3) after permitted retries, **then** the lab grades the final snapshot once for diagnosis if available, safe and within the remaining budget. Otherwise it records why grading was skipped. The run retains the implementation failure and any diagnostic result separately and starts no later checkpoint.

  If checkpoint two times out but its snapshot passes all tests, the run is still stopped. If grading itself fails, retain both failures.

<a id="ac-7"></a>

### AC-7 — Stop without a valid evaluation
- [ ] **When** grading ends without a valid verdict, **then** the lab identifies the evaluation failure and affected checkpoint, preserves available evidence and starts no later checkpoint. Five passes before interruption of an eleven-test collection, or a reported infrastructure failure, do not constitute a verdict.

<a id="ac-8"></a>

### AC-8 — Identify the exact work evaluated
- [ ] **When** I open the retained `problem-run.json` after worker disposal, **then** the [v1 run index](fixtures/scb-handoffs/v1.json) links each evaluation by run, catalog revision, problem and checkpoint to the exact graded files, their digest, the verdict if any and the supporting evidence. It distinguishes normal from diagnostic grading. A digest alone does not replace the files.

  Index paths are relative to the run directory. `revision` means catalog revision; `factoryRevision` and `evaluatorRevision` identify the other two. All required evidence resolves within the relocated package, including the files referenced by each attempt record. `digest` points to a checksum file (private evidence): lowercase SHA-256 of the exact `submission.tar` bytes, two spaces, `submission.tar` and a newline. Compare unpacked files, not archive hashes, for source continuity between checkpoints.

  Each result’s ordered `attemptIds` identify `attempts/<attemptId>/attempt.json` and the accompanying evidence. For line-driven work only the final attempt can supply the graded snapshot. If none was recovered, retain all attempt IDs but leave `submission` and `digest` null; never substitute an earlier retry’s files. A standalone evaluation lists only the requested checkpoint, with `implementation: supplied` and no attempt IDs. A whole-problem run preserves the full ordered plan, identifying every attempt, interrupted work and never-started checkpoints. `null` indicates an unavailable or inapplicable artifact, not an empty result.

<a id="ac-9"></a>

### AC-9 — Reconstruct the conditions of the run
- [ ] **When** I follow the evidence links, **then** I can identify the actual evaluator revision, environments, available tools and versions, limits, test selection and verdict settings. For line-produced work I can also retrieve the original and resolved statements, supplied assets, starting files, selected line ID and its common per-attempt evidence and linked native records, including interruptions and retries. The lab does not invent these observations for externally supplied files.

  For every line, the common attempt record identifies the attempt and run, inputs and source, model and configuration, outcome, timing, usage, and evidence references without parsing native fields. Keep unavailable observations explicit. Link separately identified native evidence relative to the attempt record. A non-Fabro line must work without Fabro fields; [plain-doer](implement-with-plain-doer-ace5ea3d-da9d-4c18-bc75-e372868e8e75.md#ac-4) still retains Fabro details. Try both [v1 evidence examples](fixtures/scb-handoffs/evidence-split.json) after moving the run. Earlier v1 packages remain readable; do not infer missing observations.

<a id="ac-10"></a>

### AC-10 — Retain measurement inputs
- [ ] **When** a started checkpoint finishes or is interrupted, **then** its retained measurement record accounts for each grader attempt, including partial observations and explicit gaps. For a completed evaluation it includes the inputs for strict, isolated and core results and the exact source scope for erosion, verbosity, AST-Grep and clone measurements. It supplies the raw quality reports or reproducibly obtainable scoring tools with versions and options. A combined flagged-line count cannot substitute for separate AST-Grep and clone counts.

  For each started checkpoint the index’s `evidence` directory contains `measurement.json` as in [v1](fixtures/scb-handoffs/v1.json). It lists grader attempts using the same timing, usage and charge units as builder attempts. The index’s `elapsedMs` is controller time. `null` means unavailable. Quality report paths are run-relative and point to raw scorer JSON; when the report is absent, use the identified tool and options on the retained source. The index’s `verdict` points to native SCB `evaluation.json`, including `tests`, `pass_counts` and `total_counts` by category, as in the archived trial (private evidence). Partial reports remain diagnostics, never valid verdicts.

<a id="ac-11"></a>

### AC-11 — Keep benchmark information out of implementation
- [ ] **When** a checkpoint begins, **then** the doer starts a fresh conversation. The lab keeps benchmark identifiers and orchestration metadata out of its task inputs and gives it no access to prior checkpoint conversations, future statements, hidden tests, reference solutions or evaluator feedback through prompts, workspace or tools. The doer can inspect carried code and run its own tests.

<a id="ac-12"></a>

### AC-12 — Find the evidence after execution
- [ ] **When** `scb implement`, `scb evaluate` or `scb run` completes or stops early, **then** the CLI identifies the output directory and where to retrieve retained files and reports execution status, not submission pass/fail labels. It exits `0` for completed execution including failing grades and `1` for operational failure including a diagnostic pass after a timeout.

<a id="ac-13"></a>

### AC-13 — Stop within operational limits
- [ ] **When** implementation or evaluation reaches its finite limit, isolation is lost or the overall budget is exhausted, **then** the CLI identifies the stage, checkpoint and reason, returns control with an operational failure and points to available partial evidence. No later checkpoint starts. In `scb run` a terminal implementation timeout still requires the AC-6 diagnostic grade if safe and within budget. No further work, including diagnostics, starts after isolation loss or exhaustion of the overall budget.

  For both launcher commands, a valid matching `timed_out` result reports a line timeout. If the controller reaches its deadline without a matching result, or the launcher returns no result, malformed data or a different attempt ID, report an operational failure and preserve safe partial evidence. Record the controller reason separately and leave the unobserved line outcome unavailable. Never synthesize a result or trust a snapshot from a rejected result. Apply AC-6 only to a reported line failure or timeout; never start later checkpoints after either kind of stop. Compare the [v1 evidence examples](fixtures/scb-handoffs/evidence-split.json) for the same attempt.

<a id="ac-14"></a>

### AC-14 — Reject an ambiguous request
- [ ] **When** I omit any argument shown in AC-1, supply an unreadable source, name an unsupported problem, checkpoint or incompatible line, or request a range or multiple lines for `scb run`, **then** the CLI identifies the invalid input and exits `2` without launching workers. Neither `implement` nor `run` selects a default line. An empty source directory is valid; omitting `--source` for checkpoint 1 is not.

<a id="ac-15"></a>

### AC-15 — Hand off a completed or interrupted run
- [ ] **Given** the workers have been disposed of, **when** I give an authorized analyst the retained run identified by AC-12, **then** they can retrieve the evidence above, including partial records and stop reasons, without my local session, live workers or rerunning the problem.

<a id="ac-16"></a>

### AC-16 — Check readiness before commissioning
- [ ] **When** commissioning the full `eve_jump_planner` run and the lab cannot confirm subscription access, all four declared input files, independent access to the pinned scorer, isolation, worker cleanup capability, detailed logging, protected evidence capture or enforceable stage and overall limits required by the [commissioning protocol](../notebook/experiments/commission-scb-lab.md), **then** it identifies the unmet condition and returns an operational failure before launching implementation or grading.

<a id="ac-17"></a>

### AC-17 — Find a supported problem
- [ ] **When** I run `scb problems`, **then** I see supported problem IDs and checkpoint counts from the catalog, including `eve_jump_planner` with 3 checkpoints, without launching workers.

<a id="ac-18"></a>

### AC-18 — Implement exactly one checkpoint
- [ ] **Given** an empty directory `./empty`, **when** I run `scb implement --problem eve_jump_planner --checkpoint 1 --assembly-line plain-doer --source ./empty --output ./cp1`, **then** the lab resolves just checkpoint 1 and invokes the selected line’s catalog-listed launcher with the attempt directory containing the request, statement, assets and empty starting tree described in AC-3. On completion I can use the complete implementation at `./cp1/source/` and retrieve the [attempt evidence](implement-with-plain-doer-ace5ea3d-da9d-4c18-bc75-e372868e8e75.md#ac-4) after disposal. No grading or progression occurs, even on failure.

  With `scb implement --problem eve_jump_planner --checkpoint 2 --assembly-line plain-doer --source ./cp1/source --output ./cp2` the fresh doer starts with supplied code and the current task only. It needs no earlier run or proof of origin. On a reported line failure or timeout retain the [failure result](implement-with-plain-doer-ace5ea3d-da9d-4c18-bc75-e372868e8e75.md#ac-3) and distinguish any recovered snapshot from a completed implementation. Apply AC-13 when there is no valid matching result.

<a id="ac-19"></a>

### AC-19 — Keep source and existing evidence intact
- [ ] **When** I provide an output path to `implement`, `evaluate` or `run`, **then** the command writes results only to a new or empty output directory and never modifies supplied source, even on failure. Reject nonempty output or an output that would change the source before launching workers, identify the conflict and exit `2` without disturbing either directory.

  Running AC-18 twice with the same populated output must leave the first attempt intact. Chaining its `source/` into a different output must work.

## Task packet
Target directory: software/scb-problem/

Use the [commissioning protocol](../notebook/experiments/commission-scb-lab.md) for the initial line-driven trial. Standalone evaluation can be developed with a [synthetic submission](../software/scb-problem/fixtures/testing.md), without waiting for the new line. A simulated line result does not demonstrate live integration. [Analysis](read-one-scb-trial-for-comparison-a317e417-5226-47ae-bd6e-f257804c82ac.md) produces the retained-run report. The new `scb` commands do not require retiring existing tools or repurposing `plain-builder`.
