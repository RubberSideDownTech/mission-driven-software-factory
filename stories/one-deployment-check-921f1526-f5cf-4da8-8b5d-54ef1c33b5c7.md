# Check deployment prerequisites in one command — 921f1526-f5cf-4da8-8b5d-54ef1c33b5c7
Status: Complete
Source: On 28 December 2026 the operator chose one read-only `./factory doctor` instead of the [separate local and cloud checks](check-deployment-65acb806-4e11-4817-a0a4-e660928a7716.md).

## Outcome
As the operator I want one report so I can spot every outstanding setup problem without having to know which flag to use. After the first trial, ask whether I could find the next correction from that report alone.

## Acceptance criteria
<a id="ac-1"></a>

### AC-1 — Discover a single check
- [x] **When** I run `./factory --help` or `./factory doctor --help` without setup, **then** help succeeds without probes, advertises only `./factory doctor` for prerequisite checks and explains its inputs, external reads, safety limits, output and exit codes.

[CLI scenarios with synthetic tools](../software/factory-deployment/command-tests/doctor.feature) · tree `316c0a532da6339ae3922d7a412da037aeeddaf0`. Both help forms worked without setup, named one check and made no calls. Help also worked without Bun.

<a id="ac-2"></a>

### AC-2 — Check both sets of prerequisites
- [x] **Given** a trusted operator terminal and working runtime, **when** I run `./factory doctor`, **then** I see the [local requirements](check-deployment-65acb806-4e11-4817-a0a4-e660928a7716.md#ac-2) and [GCP and Tailscale results](check-deployment-65acb806-4e11-4817-a0a4-e660928a7716.md#ac-3) together, even if local setup is incomplete. Only the operator tools perform external reads. No pipeline request, sign-in, settings change or deployment occurs. Unlike the earlier offline default, the command invokes the read-only operator checks without a flag.

[CLI scenarios with synthetic tools](../software/factory-deployment/command-tests/doctor.feature) · tree `316c0a532da6339ae3922d7a412da037aeeddaf0`. A single invocation displayed local results, project, zone and operator checks. Missing client settings did not suppress the expected tool calls. No pipeline request was sent.

<a id="ac-3"></a>

### AC-3 — Identify incomplete checks
- [x] **Given** the repository devcontainer identifies itself, **when** I run `./factory doctor`, **then** local settings are still checked. GCP and Tailscale checks are explicitly unknown, neither tool is invoked and I am directed to a trusted operator terminal outside the devcontainer.

[CLI scenarios with synthetic tools](../software/factory-deployment/command-tests/doctor.feature) · tree `316c0a532da6339ae3922d7a412da037aeeddaf0`. With a development environment marker, both cloud checks were marked unknown, local results remained visible and neither tool ran.

<a id="ac-4"></a>

### AC-4 — Interpret the combined report
- [x] **When** the check returns, **then** I see a summary for the whole command with [per-check outcomes and guidance](check-deployment-65acb806-4e11-4817-a0a4-e660928a7716.md#ac-4). Only all required checks passing yields exit 0. Known problems alone yield 3. Any incomplete check yields 1, including blocked checks or a missing runtime. A pass does not establish authorization, pipeline reachability or live deployment success.

[CLI scenarios with synthetic tools](../software/factory-deployment/command-tests/doctor.feature) · tree `316c0a532da6339ae3922d7a412da037aeeddaf0`. The combined summary returned 0 when all checks passed, 3 for known issues alone and 1 for incomplete results even with other problems. A missing runtime returned 1.

<a id="ac-5"></a>

### AC-5 — Retire the old option
- [x] **When** I run `./factory doctor --cloud`, **then** the command returns usage error 2 without running checks and directs me to the single command.

[CLI scenarios with synthetic tools](../software/factory-deployment/command-tests/doctor.feature) · tree `316c0a532da6339ae3922d7a412da037aeeddaf0`. The old option returned 2 with a pointer to the single command. No tool or pipeline received a request.

## Task packet
Target directory: software/factory-deployment/

Preserve deploy and status. Use synthetic tools and no live credentials for acceptance checks. The devcontainer warning is not an isolation boundary.
