# Deploy a private factory with the Pi CLI agent — fd425312-a8f9-4600-8fe8-dd4175eb0272
Status: Proposed
Epic: Commission a shared factory
Order: 1
Source: Operator’s 25 December 2026 request to separate deployment from adding a mission. The operator added pipeline-driven delivery on 26 December 2026. See the [bootstrap findings](../notebook/entries/2026-12-24-roam-bootstrap.md).

## Outcome
As the factory operator, I want the Pi CLI agent in a fresh checkout to help me deploy and verify a private factory before I choose what to work on. After setup, ask which steps still depended on the original builder or an earlier conversation.

## Acceptance criteria
<a id="ac-1"></a>

### AC-1 — See the plan before making changes
- [ ] **Given** a fresh checkout of a reviewed revision, a working Pi CLI and no running Roam installation, **when** I start `pi` at the repository root and ask for a deployment plan, **then** the agent uses the delivery pipeline’s local planning stage and the checkout’s infrastructure definitions to show the target, intended resources, costs with assumptions and unknowns, required authorizations and my next step. It distinguishes supplied inputs from missing or unverified prerequisites. Planning needs neither a mission nor cloud credentials and makes no infrastructure changes or purchases.

Example: “Plan a private factory on GCP in us-central1. Don’t deploy.” Without a project, Pi identifies that gap rather than assuming an account. An estimate is not a live availability check.

<a id="ac-2"></a>

### AC-2 — Deploy an empty installation
- [ ] **Given** an authorized cloud account and no prepared host, **when** I ask the repo’s Pi CLI agent to deploy, **then** it guides me through owner enrollment and requests a delivery pipeline run for the reviewed infrastructure as code. I can retrieve the run and its outcome after closing Pi. With the prerequisites in place and my approval I get an always-on, persistent GCP Roam controller. It has no mission workspaces, not even one for factory development. Deployment neither provisions development workers nor connects mission repositories, imports client data or invites clients.

<a id="ac-3"></a>

### AC-3 — Limit provisioning authority
- [ ] **When** a deployment is requested, **then** infrastructure permits changes only through the protected pipeline executor and within my explicit authorization for the matching revision, tested artifacts, plan, target and spending limits. Without matching authorization nothing changes and Pi identifies what is missing. Neither the agent nor the checkout can retrieve reusable provisioning credentials.

<a id="ac-4"></a>

### AC-4 — Verify private entry
- [ ] **When** I follow Pi’s access guidance, **then** I can sign into Roam through the approved private route. Only the operator is enrolled. An excluded device cannot reach Roam, including through a public fallback. An admitted device without operator sign-in cannot read the installation’s private contents. No sign-in secret appears in agent output or deployment logs.

<a id="ac-5"></a>

### AC-5 — Work independently of the setup machine
- [ ] **Given** I have signed in, **when** I switch off the computer used for setup, **then** I can open the same installation and sign in from another authorized device without restarting or relaying through the first computer.

<a id="ac-6"></a>

### AC-6 — Know whether the installation is ready
- [ ] **When** I ask the repo’s Pi CLI agent for the deployment outcome, including after an interruption, **then** it distinguishes verified results, failed checks and unknown outcomes. It identifies the installation, remaining resources, unresolved costs and the next safe action. It cannot report readiness to add a mission without live confirmation of the deployment and private entry, including the access denials. Simulations, skipped probes and unreachable targets do not count as verified denials.

<a id="ac-7"></a>

### AC-7 — Avoid duplicate resources after a lost response
- [ ] **Given** a resource creation has an unknown outcome, **when** an automatic or operator-requested retry comes due, **then** the earlier attempt is reconciled with provider inventory before any retry. If the resource exists Pi identifies it without creating another. If the outcome remains unknown the deployment stops without repeating the operation.

<a id="ac-8"></a>

### AC-8 — Deploy again without resetting the factory
- [ ] **Given** a verified installation, **when** I repeat the deployment from a fresh checkout with the same approved inputs, **then** Pi confirms the same installation without duplicate resources, lost enrollment or weaker restrictions. Any missions added since setup, their work and their access boundaries remain intact. Empty describes a new installation, not the desired state of every rerun.

<a id="ac-9"></a>

### AC-9 — Prepare a release without deploying it
- [ ] **When** I submit a factory release candidate to the delivery pipeline, **then** it automatically prepares and tests the exact combination of factory software, platform and deployment definitions without live credentials or changes to the installation. I can identify the revision, artifacts, checks and results for that run. Failed or missing required checks block release. Passing checks alone cannot integrate or deploy code. Only the independently reviewed, tested artifacts can be deployed, not replacements built after approval.

Example: submit a change that disables its own failing check. The pipeline rules already in force still judge the candidate. An edited workflow cannot grant itself release authority.

## Task packet
Target directory: software/factory-deployment/

[Architecture and build order](../software/factory-deployment/architecture.md) · [Capability map and evaluation examples](../software/factory-deployment/capabilities_spec.md)

Start with AC-1 using the existing Pi CLI. Tailscale is the preferred private route. Leave the infrastructure engine open. Recovery from a lost controller is separate from deployment. This story does not authorize a live run. Apply [DR-0006](../decisions/0006-contain-agent-execution-through-infrastructure.md) and [DR-0007](../decisions/0007-review-public-changes-before-integration.md).
