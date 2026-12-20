# Analyze a retained SCB experiment — a317e417-5226-47ae-bd6e-f257804c82ac
Status: Proposed
Epic: Compare SCB runs
Order: 3
Source: The [lab commissioning question](../notebook/experiments/commission-scb-lab.md) requires a local report that a fresh analyst can reconstruct after worker disposal.

## Outcome
As a factory experimenter I want to reconstruct one run from its retained evidence so I can decide whether to expand the trial, repair evidence capture or investigate an interruption. After delivery, observe which decision the operator can make from the report and what they still need to ask the analyst.

## Acceptance criteria
<a id="ac-1"></a>

### AC-1 — Discover analysis
- [ ] **When** I run `scb analyze --help`, **then** it exits successfully without starting analysis or workers, explains how to reconstruct a retained experiment and shows `scb analyze --run ./trial --output ./analysis`. Both directories are required: the run contains `problem-run.json` and the output receives `report.json`.

<a id="ac-2"></a>

### AC-2 — Reconstruct one experiment without rerunning it
- [ ] **Given** a relocated copy of a synthetic three-checkpoint trial at `./trial`, **when** I run `scb analyze --run ./trial --output ./analysis`, **then** I get `./analysis/report.json` identifying the run, problem and three ordered checkpoint observations from the index’s selected verdicts. Extra copies do not count. Analysis does not modify the retained files, launch workers or regrade submissions.

  Apply the same command to a completed or interrupted [v1 run](evaluate-one-scb-problem-with-fabro-a78ab8d1-935f-4157-8f1a-e9b2b096e3e4.md#ac-8). Follow its index to attempt records, measurements and evidence. A fresh analyst must be able to produce the report with just the relocated package and obtainable pinned scoring tools after disposal, without the original paths, operator’s sheet or session, or a published reference.

<a id="ac-3"></a>

### AC-3 — Trace each measurement
- [ ] **When** I follow a reported checkpoint observation, **then** I can trace it to the indexed evaluation, exact graded submission and matching digest. A missing or mismatched artifact is identified rather than silently substituted. Catalog, evaluator and factory revisions are labelled separately. For each later line-driven checkpoint the report traces the first attempt’s starting files to the preceding graded tree and distinguishes a byte-for-byte match, a mismatch and unavailable evidence. Supplied assets are not carried source.

<a id="ac-4"></a>

### AC-4 — Reconstruct correctness
- [ ] **When** I inspect a retained run, **then** I see strict, isolated and core counts with denominators per evaluated checkpoint and corresponding solve rates for the run, with whole-problem status where applicable.

  Apply upstream SCB’s [correctness definitions](../software/scb-analysis/README.md). Distinguish test pass counts, solved checkpoints and whole problems. Show the expected population and observed coverage separately.

<a id="ac-5"></a>

### AC-5 — Reconstruct quality
- [ ] **When** I inspect a run with [recoverable scoring inputs](evaluate-one-scb-problem-with-fabro-a78ab8d1-935f-4157-8f1a-e9b2b096e3e4.md#ac-10), **then** I see erosion, verbosity, AST-Grep and clone measurements per checkpoint and their means, including the scorer version, file scope, units and contributing counts. Use the raw upstream SCB reports or pinned upstream scoring tools on the retained source. Flag incompatible definitions and unavailable measures rather than substituting a combined count for AST-Grep.

<a id="ac-6"></a>

### AC-6 — Account for interrupted trials
- [ ] **When** I read a stopped run, **then** the report distinguishes completed grades including failing tests, implementation failures, diagnostic grades, interrupted evaluations and unattempted checkpoints. It shows the stop reason. Missing observations remain missing, not zero scores, zero cost or fast completions.

  In the [synthetic stopped run](fixtures/scb-handoffs/v1.json), checkpoint two timed out. A diagnostic pass there cannot establish successful execution, and checkpoint three has no observed grade. Report diagnostic results separately rather than claiming a published scoring policy for them.

  Distinguish a valid matching line timeout from an operational failure with no valid matching launcher result. In the latter case show the controller reason and available partial evidence without inventing a line outcome. Compare the [v1 evidence examples](fixtures/scb-handoffs/evidence-split.json).

<a id="ac-7"></a>

### AC-7 — Count time and usage once
- [ ] **When** I trace a retained run’s timing and token totals, **then** I can account for every attempt by checkpoint, role and run ID, including retries, without double-counting stage, dump or inspection copies. For each implementation attempt the report shows the requested and observed provider, model and effort, plus the actual billing basis. Unavailable observations are explicit.

  Do not infer missing controller elapsed time or charges from worker durations or tokens. Report cost per checkpoint only where its basis is known; subscription usage is not comparable API spend.

  Read common identity, inputs, source, model and configuration, outcome, timing, usage and evidence references without parsing vendor fields. Retain the link to native evidence separately. Exercise a non-Fabro attempt with no Fabro fields and keep legacy packages readable with explicit gaps.

<a id="ac-8"></a>

### AC-8 — Protect inputs and previous reports
- [ ] **When** either required argument is missing, the run index is unreadable, the output directory is nonempty or writing there would modify the run, **then** the command identifies the problem and returns an error without changing the run or existing output. A readable stopped run with missing observations is analyzed under AC-6, not rejected as a failed experiment.

## Task packet
Target directory: software/scb-analysis/

Use [synthetic handoffs](fixtures/scb-handoffs/v1.json) and a relocated v1 package. Follow the [independent handoff](../notebook/experiments/commission-scb-lab.md#independent-handoff) for commissioning. Comparing runs and building visualizations are separate questions.
