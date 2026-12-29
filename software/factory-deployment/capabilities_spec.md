# Deploy, enroll and update through a delivery pipeline

**Proposed behavior, not an implementation report.** This is the current capability map for the [initial architecture](architecture.md). The operator owns agreement. An agent can propose changes. [Agree on the behavior before implementation](../../decisions/0004-establish-an-explicit-behavioral-contract.md); neither a story review nor this map authorizes a deployment.

## How to use this contract

A story proposes a change. Each row below selects the acceptance criteria (ACs) that specify a capability, names the boundary and gives an example that should discriminate between implementations. Read the linked criteria as part of the contract; the table does not replace them. No criteria in this first proposal have implementation evidence yet.

When an agreed change replaces a promise, change the relevant links and examples together. Keep links to unaffected criteria, including those in older stories. Do not rewrite frozen promises. If the map, examples and selected criteria disagree, resolve that with the operator before building. Record the exact Git tree and criterion IDs for the attempt. This applies the [Phoenix distinctions](../../domain/references.md#design--problem-framing) without requiring a code generator or a second requirements database.

[Continuous delivery](architecture.md#continuous-delivery) applies across these operations. Planning can stop locally. For a live change the operator can follow one run from exact inputs to an independently verified outcome. A successful build means neither approved nor installed.

## Deploy a factory installation

**Boundary:** From reviewed definitions and operator-supplied target information to a plan, then, only under separate authority, to one verified private installation. Deployment owns controller resources, not the list of missions. On a rerun it must not make a populated installation empty.

| Operator decision | Selected promises | Distinguishing example |
|---|---|---|
| Is the candidate ready? | [Deploy 9](../../stories/deploy-private-factory-fd425312-a8f9-4600-8fe8-dd4175eb0272.md#ac-9) | A green build with no live approval leaves the running release unchanged. A rebuild from the same tag cannot substitute for the tested artifacts. |
| What would be created? | [Deploy 1](../../stories/deploy-private-factory-fd425312-a8f9-4600-8fe8-dd4175eb0272.md#ac-1) | A region without a project still permits an estimate. Pi identifies the missing project; it cannot claim a live quota check. |
| May anything change? | [Deploy 2](../../stories/deploy-private-factory-fd425312-a8f9-4600-8fe8-dd4175eb0272.md#ac-2) · [3](../../stories/deploy-private-factory-fd425312-a8f9-4600-8fe8-dd4175eb0272.md#ac-3) | An approval for one project cannot create in another. A fresh approved deployment creates no factory mission, client or worker. |
| Can I enter privately from another device? | [Deploy 4](../../stories/deploy-private-factory-fd425312-a8f9-4600-8fe8-dd4175eb0272.md#ac-4) · [5](../../stories/deploy-private-factory-fd425312-a8f9-4600-8fe8-dd4175eb0272.md#ac-5) | A second authorized device works with the first off. Private network access alone does not admit the visitor to Roam. |
| Is it ready for enrollment? | [Deploy 6](../../stories/deploy-private-factory-fd425312-a8f9-4600-8fe8-dd4175eb0272.md#ac-6) | A running VM and a timed-out negative probe are not proof of private entry. Report the gap, not “ready”. |
| What happens if I repeat it? | [Deploy 7](../../stories/deploy-private-factory-fd425312-a8f9-4600-8fe8-dd4175eb0272.md#ac-7) · [8](../../stories/deploy-private-factory-fd425312-a8f9-4600-8fe8-dd4175eb0272.md#ac-8) | A lost reply followed by discovery of the original VM cannot cause a second creation. A later rerun keeps the Software Factory workspace and its work. |

### First implementation handoff: Deploy 1 only

Start `pi` in a fresh checkout with an authorized model but no cloud credentials. Ask: **“Plan a private factory on GCP in us-central1. Don’t deploy.”** No existing Roam, local cloud profile or prior conversation should supply the answer.

A useful response names the proposed controller, storage and private route, separates supplied facts from estimates and unchecked inputs, and makes the next operator action clear. For example: “Project not supplied. Confirm the project before any live check. No resources changed.” The target is an empty installation. Show the basis of any price rather than treating a past estimate as a current quote. Changing a sizing input in an independently reviewed fixture must change the affected plan, not the mission count.

Use the repository’s existing Pi interface. Keep the calculation testable apart from the model’s explanation. Follow the [software architecture](../architecture_spec.md), [implementation](../implementation_spec.md) and [acceptance test](../acceptance_test_spec.md) specs. A fixture can check arithmetic or missing values; only a real agent exercise can establish that someone can obtain the plan through `pi`. Inspect access and effects outside the agent, not by asking it whether it made changes. This slice neither creates a cloud account nor implements apply.

## Add a mission workspace

**Boundary:** From a verified installation, one mission identity, allowed repositories, environment and access limits to one enrolled workspace. An installation can host zero or more missions. A mission is not a running worker. The same workspace can outlive replacement of its development environment.

| Operator decision | Selected promises | Distinguishing example |
|---|---|---|
| What am I adding, and where? | [Add 1](../../stories/add-mission-workspace-3f864865-2ba0-4f94-9a0f-42670ec7fc56.md#ac-1) · [2](../../stories/add-mission-workspace-3f864865-2ba0-4f94-9a0f-42670ec7fc56.md#ac-2) | Name the verified installation explicitly. Add the Software Factory first, without modifying the deployment checkout, redeploying the controller or inviting anyone. |
| Can I commission work and leave? | [Add 3](../../stories/add-mission-workspace-3f864865-2ba0-4f94-9a0f-42670ec7fc56.md#ac-3) | From another device inspect a failing check, the change and the passing rerun. A change to factory code cannot change its own live controls. |
| What can the assignment reach? | [Add 4](../../stories/add-mission-workspace-3f864865-2ba0-4f94-9a0f-42670ec7fc56.md#ac-4) · [5](../../stories/add-mission-workspace-3f864865-2ba0-4f94-9a0f-42670ec7fc56.md#ac-5) | A website edit works; its test cannot write to an unrelated backend, even in the same mission. A single mission cannot demonstrate cross-mission isolation. |
| Can one mission exhaust another’s allowance? | [Add 6](../../stories/add-mission-workspace-3f864865-2ba0-4f94-9a0f-42670ec7fc56.md#ac-6) | Refuse the excess request while other missions complete their work. |
| Can I repeat it and trust the result? | [Add 7](../../stories/add-mission-workspace-3f864865-2ba0-4f94-9a0f-42670ec7fc56.md#ac-7) · [8](../../stories/add-mission-workspace-3f864865-2ba0-4f94-9a0f-42670ec7fc56.md#ac-8) | Match the existing workspace and worker before resuming. A conflicting binding stops the addition; a successful login is not proof of useful work. |

## Update a factory installation

**Proposed boundary:** From an observed installation and a specific target release to a verified transition or an explicit stop. Neither adding a workspace nor deploying a client application is part of an update. The release identifies both the factory software and the platform, even when one stays fixed.

| Operator decision | Selected promises | Distinguishing example |
|---|---|---|
| What would change? | [Update 1](../../stories/update-factory-75d274f6-9076-46d5-a895-831e6772bcbe.md#ac-1) | The repo says B but the installation still runs A. Report both. |
| Can I change either component or both? | [Update 8](../../stories/update-factory-75d274f6-9076-46d5-a895-831e6772bcbe.md#ac-8) | Separate successful tests with the previous versions cannot qualify a new pair. |
| Is the switch safe and authorized? | [Update 2](../../stories/update-factory-75d274f6-9076-46d5-a895-831e6772bcbe.md#ac-2) · [3](../../stories/update-factory-75d274f6-9076-46d5-a895-831e6772bcbe.md#ac-3) | An active assignment that cannot pause safely blocks the switch even with approval. |
| Can work resume? | [Update 4](../../stories/update-factory-75d274f6-9076-46d5-a895-831e6772bcbe.md#ac-4) · [5](../../stories/update-factory-75d274f6-9076-46d5-a895-831e6772bcbe.md#ac-5) | A changed status report with a newly accessible controller shell is not success. |
| What if the switch was interrupted or repeated? | [Update 6](../../stories/update-factory-75d274f6-9076-46d5-a895-831e6772bcbe.md#ac-6) · [7](../../stories/update-factory-75d274f6-9076-46d5-a895-831e6772bcbe.md#ac-7) | A timeout is not proof that A is still installed. After B is verified, an old A checkout cannot undo it. |

## Handoff across the authority boundary

Treat these as proposed design checks for the later execution slice. Agree on cases that change a verdict before implementing them. Do not use a conversational “yes” as a credential.

1. **Describe.** The local estimate requires no provider access. Before applying anything, the trusted executor independently resolves the exact reviewed inputs, current inventory, intended change and cost limits. The operator sees the actual proposed effects, not just Pi’s summary.
2. **Authorize.** Bind independent approval to the operation, immutable revision, exact executable plan, installation and any mission, limits and attempt. Serialize changes affecting the same installation. Recheck authority and relevant state before mutation. A changed target, obsolete plan or withdrawn approval stops the operation for a new decision. A budget alert alone cannot enforce a ceiling.
3. **Account.** Record intent outside the target before a side effect. Match outcomes to the attempt and actual provider resource identities. After interruption distinguish already present, proven absent and unknown. Retry only when absence and authority are established. A known installation whose controller disappeared is a recovery case, not permission for a fresh install.
4. **Verify.** An independent observer checks actual effects. Hand back nonsecret resource references, grants, outstanding cost exposure, verified and failed checks, unknowns and the next safe action. A failure of a working test differs from a test that never ran. Enrollment consumes current verification, not a stale “ready” label after access changes.

## Review and provenance

Walk one changed and one unchanged promise from the table to the selected AC and its evidence. For example, replacing the worker provider requires reassessing enrollment and containment. It does not change the promise that planning needs no cloud credentials. If shared setup changed, rerun affected checks rather than transferring a pass by analogy.

For each assessed promise retain the story UUID and AC, spec and candidate revisions, evaluation revision, live or simulated conditions, observation, independent verdict and remaining uncertainty. Link safe evidence identifiers under the AC. Keep traces, sensitive plans and execution receipts private; keep human approval and its scope separate from the verdict. A missing check is incomplete, not proof of failure or success. See [DR-0002](../../decisions/0002-validate-artifacts-at-handoff.md) and the [earlier regeneration question](../../notebook/entries/2026-12-14-stories-as-deltas.md).
