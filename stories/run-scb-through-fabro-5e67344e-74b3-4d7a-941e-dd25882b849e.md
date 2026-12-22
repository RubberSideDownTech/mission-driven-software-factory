# Run a full cfgpipe experiment through Fabro — 5e67344e-74b3-4d7a-941e-dd25882b849e
Status: In progress
Source: Operator request for Fabro-managed Daytona implementation and startup-installed grading, then a clean-rebuild commissioning run.

## Outcome
As a lab operator I want to run an experiment without maintaining a grader image or handling a separate Daytona key. Observe whether a first-time operator needs any intervention between signing in and reading the report.

## Acceptance criteria
<a id="ac-1"></a>

### AC-1 — Open the lab
- [ ] **Given** a clean supported devcontainer rebuild with Fabro authentication and registered environments, **when** I open the terminal and run `scb doctor`, **then** all [live setup probes](check-scb-readiness-47b0d012-1439-4b38-91b9-d7d2ca01f258.md#ac-2) pass without manual tool installation, private activation files, earlier runs or a separate Daytona credential. Opening the workspace does not start a worker; help describes any billable probes.

<a id="ac-2"></a>

### AC-2 — Separate implementation and grading
- [ ] **Given** authorization, **when** I run `scb run --problem cfgpipe --assembly-line plain-doer --output ./trial`, **then** Fabro dispatches a Daytona doer and a distinct fresh script-only Daytona grader per checkpoint. The grader installs its pinned tools at startup without a custom Daytona image. It runs without network access, controller credentials or model calls. No submission executes on the controller.

<a id="ac-3"></a>

### AC-3 — Account for worker disposal
- [ ] **When** a worker completes, **then** the operator can identify the worker and verify retained evidence and cleanup before advancing. A failed installation, missing verdict or unconfirmed cleanup stops the experiment without treating the problem as solved or falling back to local execution.

<a id="ac-4"></a>

### AC-4 — Reconstruct the experiment
- [ ] **Given** a completed six-checkpoint experiment and no remaining workers, **when** I run `scb analyze --run ./trial --output ./analysis` and repeat with a fresh destination, **then** both reports agree with the six native grades and each other, with retained quality reports and verifiable submission archives.

## Task packet
Target directory: software/scb-problem/

Use the established Fabro server, subscription limits and protected environments. Build-time package downloads are not permission for a grading sandbox to go online. No automatic retries of implementation or grading.
