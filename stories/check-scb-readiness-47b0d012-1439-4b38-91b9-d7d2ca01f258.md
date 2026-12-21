# Check SCB readiness before starting a worker — 47b0d012-1439-4b38-91b9-d7d2ca01f258
Status: In progress
Source: Operator request for a terminal preflight before repeating the cfgpipe experiment after a devcontainer rebuild.

## Outcome
As a lab operator I want to find missing setup before spending worker time. After a rebuild, observe whether an operator can identify the next setup action without reading the source.

## Acceptance criteria
<a id="ac-1"></a>

### AC-1 — Discover the check
- [ ] **When** I request `scb doctor --help`, **then** it exits 0 without running probes and explains `scb doctor`, its environment, grader invocation, limitations and exit codes. Extra arguments without help exit 2 before any probes.

<a id="ac-2"></a>

### AC-2 — Exercise the isolated path
- [ ] **Given** the live cfgpipe setup, **when** I run `scb doctor`, **then** it exits 0 only after reading the pinned six-checkpoint plan, checking the plain-doer launcher and Fabro server and workflow with the launcher's environment, and obtaining a matching failing checkpoint-one verdict and quality report for a synthetic Python submission through the isolated grader. It names what still requires operator confirmation. It starts no doer or model call and removes temporary probes.

<a id="ac-3"></a>

### AC-3 — Locate missing setup
- [ ] **When** I run `scb doctor` with unavailable prerequisites or an unsuccessful probe, **then** it exits 1, identifies each failing area and how to investigate, and does not describe a fixture or a nonfunctional grader as ready.

## Task packet
Target directory: software/scb-problem/

Use the existing isolated run contract. The operator supplies a trusted isolated grader. Preflight does not certify containment, billing controls or remote worker availability.
