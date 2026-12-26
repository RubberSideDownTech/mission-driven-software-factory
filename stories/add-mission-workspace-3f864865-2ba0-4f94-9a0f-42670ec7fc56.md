# Add one mission workspace with the Pi CLI agent — 3f864865-2ba0-4f94-9a0f-42670ec7fc56
Status: Proposed
Epic: Commission a shared factory
Order: 2
Source: Operator’s 25 December 2026 request to add the Software Factory first because we control it, then use the same operation for clients. The operator added pipeline-driven delivery on 26 December 2026. See the [authority investigation](../notebook/entries/2026-12-24-roam-authority.md).

## Outcome
As the factory operator, I want to add one mission to an existing installation so I can start work without rebuilding the factory or interrupting another mission. After adding the second mission, ask which steps still required changing the factory itself.

## Acceptance criteria
<a id="ac-1"></a>

### AC-1 — Choose one mission and its destination
- [ ] **Given** an [installation verified for onboarding](deploy-private-factory-fd425312-a8f9-4600-8fe8-dd4175eb0272.md#ac-6), **when** I start `pi` at the repository root and ask to add one mission, **then** the agent presents the delivery pipeline’s plan identifying the destination, mission, permitted repositories, development environment, required access, limits and expected costs or unknowns for my review. Missing or ambiguous bindings stop the operation without changes. No other mission is required.

First example: “Add the Software Factory mission to the private factory we deployed. Use the reviewed factory repository.” Pi distinguishes the checkout used for deployment from the development copy. The operator confirms the target rather than relying on a previous conversation.

<a id="ac-2"></a>

### AC-2 — Add exactly one workspace
- [ ] **When** I authorize the proposed addition for that target and scope, **then** the Pi CLI agent requests an enrollment run through the delivery pipeline. I can inspect the run and open exactly one new mission workspace in Roam with its own development environment and the approved repositories. The controller is not redeployed. Existing missions retain their work, availability and access restrictions. Only the authorized enrollment run can change the requested resources or grants. A direct request from the agent cannot bypass it. Adding a mission neither invites a client nor grants production access.

For the demonstration, add the Software Factory first. Repeat the same operation separately for Client A and Client B using synthetic applications. Use no real client data or credentials in any step.

<a id="ac-3"></a>

### AC-3 — Do useful work
- [ ] **When** I commission a small change in the new workspace and switch off my workstation, **then** the work continues in the assigned development environment. From a second authorized device I can inspect the relevant failing check, the proposed change and the passing result of the same check. Nothing integrates or deploys automatically. A factory improvement changes only the development copy, not the operating installation or its controls.

<a id="ac-4"></a>

### AC-4 — Enforce developer access from the outset
- [ ] **When** I verify the new mission, **then** infrastructure limits its engineering agent and subagent from the outset to the access a developer needs for that specific assignment. They can perform the assigned change but cannot administer the mission, expand their grants, run commands on the controller or retrieve reusable credentials. The same limits and checks apply to generated code, builds and tests regardless of who launches them. I can inspect both authorized actions and enforced denials, including an unnecessary operation within the same mission.

Example: for a website-only change the agent can edit the website but an attempted write to the same mission’s unrelated backend repository is denied.

<a id="ac-5"></a>

### AC-5 — Keep missions separate in both directions
- [ ] **Given** other missions on the installation, **when** I verify the addition, **then** engineering agents, subagents and the code and checks they run cannot reach another mission’s files, session contents, messages, services or credential references in either direction, including via shared tools and forwarding. Each denial is paired with evidence that the intended party could reach the target.

Use harmless substitutes. After the third addition, verify all six directions. A first mission alone gives no evidence of separation between missions.

<a id="ac-6"></a>

### AC-6 — Contain an overrun
- [ ] **Given** multiple missions have authorized work within a bounded trial, **when** one requests more worker capacity than its allowance, **then** the excess request is denied without taking capacity from the others. Those missions can still complete their checks. Pi identifies the affected mission and limit.

<a id="ac-7"></a>

### AC-7 — Resume without duplicating workspaces or workers
- [ ] **Given** a completed or interrupted addition, **when** I repeat it or a retry is proposed, **then** Pi reconciles the workspace and worker inventory first. A matching completed addition reopens the same work without duplicate resources or grants. Conflicting bindings or unknown outcomes stop further changes and identify what I must resolve.

<a id="ac-8"></a>

### AC-8 — Distinguish setup from a verified mission
- [ ] **When** I ask the repo’s Pi CLI agent for the result, **then** it identifies the mission, resources, outstanding costs or unknowns and next safe action. It distinguishes live observations, failed checks and missing evidence. It cannot claim verified work or isolation from a simulated result, skipped check, unavailable target or voluntary refusal. The three-mission demonstration requires useful work in each, verified boundaries in all directions and the overrun check.

## Task packet
Target directory: software/factory-deployment/

[Architecture and build order](../software/factory-deployment/architecture.md) · [Capability map and evaluation examples](../software/factory-deployment/capabilities_spec.md)

The worker provider is open. This story does not authorize infrastructure spending, client access or changes to the running factory release. Apply [DR-0006](../decisions/0006-contain-agent-execution-through-infrastructure.md) and [DR-0007](../decisions/0007-review-public-changes-before-integration.md).
