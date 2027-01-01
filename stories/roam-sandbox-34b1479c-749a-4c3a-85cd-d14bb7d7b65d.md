# Check and provision the first Roam sandbox VM — 34b1479c-749a-4c3a-85cd-d14bb7d7b65d
Status: In progress
Epic: Private Roam trial
Order: 1
Source: On 29 December 2026 the operator replaced the pipeline-only contract of PR #8 with direct local commands and authorized a bounded, disposable trial subject to safeguards.

## Outcome
As the operator I want to provision the infrastructure for one private Roam trial directly from my CLI and check it again independently, so I can decide whether to proceed to private enrollment without ordering another VM. Observe whether an operator with a fresh checkout can distinguish absent, misconfigured and matching infrastructure without consulting a submission log.

## Acceptance criteria
<a id="ac-1"></a>

### AC-1 — Start from the checkout
- [ ] **When** I run `./factory --help` without credentials or Bun, **then** I see how to invoke `./factory doctor`, `./factory deploy` and `./factory status`, supply the sandbox project, zone, network, deadline and access, and interpret their costs, results, limits and exit codes. No setup or external request occurs.

<a id="ac-2"></a>

### AC-2 — Check before spending
- [ ] **When** I run `./factory doctor`, **then** I can tell whether the local tools, selected target, trial window, available zone, network prerequisites and current VM and disk inventory permit a first attempt. Missing or conflicting settings, unavailable checks, unexpected inventory or public ingress cannot pass. I see the problem and next action, without signing in or changing anything.

<a id="ac-3"></a>

### AC-3 — Provision the sandbox directly
- [ ] **Given** an authorized empty sandbox with the checks satisfied and infrastructure limiting the caller's access to one hour or less with no reusable cloud credentials available inside the workspace, **when** I run `./factory deploy`, **then** the invoking machine requests one VM in the selected project, zone and network, with no attached cloud identity or GPU, at most one e2-medium and one boot disk of at most 30 GB. The VM starts a pinned, initially empty Roam as a non-root service listening only on loopback with persistent storage across restarts. The VM is scheduled for deletion at the fixed trial deadline within the authorized hour with its boot disk set to auto-delete. No credentials enter VM metadata, the checkout or command output. No public ingress, Pi agent, pipeline, customer data, workers or model setup. I can identify the target, expected release, lifetime, cost uncertainty and next check; creation is not proof of readiness.

<a id="ac-4"></a>

### AC-4 — Stop instead of guessing
- [ ] **When** I repeat deploy, supply invalid arguments or only the old socket settings, or preflight fails, **then** nothing is created, changed or deleted. I can distinguish an existing trial from a problem. No command uses the old pipeline even when configured. No raw provider errors or secrets appear.

<a id="ac-5"></a>

### AC-5 — Check the actual resources
- [ ] **Given** the selected target, original deadline and the same externally bounded read access from a fresh checkout without workspace credentials, **when** I run `./factory status`, **then** I see a current read-only assessment of VM and disk inventory, placement, trial identity, release configuration, size, running state, network safeguards, cloud identity and scheduled deletion. Missing, unexpected, changed or unverifiable resources cannot pass. A running matching VM is not reported as a working Roam service or proof of private access. I see what remains to check and whether resources could still incur charges.

<a id="ac-6"></a>

### AC-6 — Reconcile after expiration
- [ ] **When** I run `./factory status` after the deadline, **then** current inventory distinguishes no remaining VM or disk from a surviving VM, a retained disk or an incomplete check. No resources are started, renewed or deleted by status. Empty inventory does not establish settled billing.

<a id="ac-7"></a>

### AC-7 — Lost creation reply
- [ ] **When** the create reply is lost, **then** I see that the outcome is uncertain and that I should check the same target with `./factory status` without resubmitting. There is only one create request, even when the VM now exists.

## Task packet
Target directory: software/factory-deployment/

This is the infrastructure slice, not acceptance of the full installation. Tailscale enrollment, browser verification and final charge reconciliation still follow. The CLI is not the security boundary. Live execution requires independently bounded access, verified network and cleanup safeguards and remaining budget per [DR-0006](../decisions/0006-contain-agent-execution-through-infrastructure.md). Keep the trial distinct from a retained installation.
