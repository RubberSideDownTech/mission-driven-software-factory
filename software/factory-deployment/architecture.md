# From a fresh checkout to a working factory

**Design proposal · no deployment yet.** Deploy an empty, private installation. Then add the Software Factory as its first mission, through the same operation that will add other missions. The first change we build inside it should improve the factory’s development copy without changing the system running the experiment.

**Start here as an implementer:** read the [capability contracts](capabilities_spec.md), then [Deploy AC-1](../../stories/deploy-private-factory-fd425312-a8f9-4600-8fe8-dd4175eb0272.md#ac-1). Confirm agreement before coding. The first deliverable is a useful plan from the repository’s Pi CLI agent, not a server, a new CLI or a provider selection exercise.

## From feedback to working software

Use [Deploy AC-1](../../stories/deploy-private-factory-fd425312-a8f9-4600-8fe8-dd4175eb0272.md#ac-1) for the first pass. The story proposes a change. The [capability map](capabilities_spec.md) identifies which promises to implement. Evidence says which ones a particular build actually met. Check the starting point rather than assuming the last build still matches today’s intent.

```mermaid
flowchart TD
    F[Outer loop feedback] --> D[Discover the need through examples]
    D --> S[Propose a change in a story]
    S --> K[Check shared meanings and refine if needed]
    K --> A[Agree on the behavioral contract]
    A --> E[Define checks for changed and unchanged promises]
    E --> B[Implement and verify]
    B --> R{Independent review}
    R -->|Correction| B
    R -->|Unclear intent| D
    R -->|Passed| C[Ready for a delivery decision]
    C -->|Authorized delivery| O[Observe the outcome with the operator]
    O --> F
```

| Step | First pass: planning without provisioning |
|---|---|
| Discover the decision | The operator wants to judge a private installation before choosing a cloud project. A missing project should prevent claims of live verification, not prevent an estimate. |
| Agree on the change | Confirm the example and the rule in the operator’s words. [Refine shared meanings](../../decisions/0015-refine-domain-knowledge-from-stories.md) only where needed. Agree on the criterion and record the baseline before coding. |
| Decide what would count as evidence | Vary only controller size in a priced fixture. The compute estimate should follow the fixture. The requested region, missing project and absence of infrastructure changes should not vary. An identical canned answer must fail even if it sounds credible. |
| Build and verify | Implement only the pipeline’s local planning stage and its Pi CLI handoff. Check the calculation separately from the [fresh-session exercise](../../notebook/experiments/roam-deployment-plan.md). Inspect effects independently of what Pi says. |
| Review and learn | Follow the [independent handoff](../implementation_spec.md#hand-off). Link evidence to the assessed revision and criterion. A passing result is not deployment authority. Ask whether the operator can decide what to do next. Feed missing or misleading information back into discovery. |

The [reconstruction exercise](../../notebook/experiments/roam-deployment-plan.md#can-another-builder-reconstruct-the-planner) asks whether the retained information is sufficient. The [sandbox investigation](../../notebook/entries/2026-12-25-roam-deployment-gaps.md#can-a-local-container-rehearse-installation) concerns a later installation, not a dependency of this slice.

## Who uses the factory? · C4 context

```mermaid
flowchart LR
    O[Factory operator] -->|Commissions work| F[Software factory]
    F -->|Provisions| P[Infrastructure providers]
    F -->|Inference| M[Model providers]
    F -->|Reads| G[Git host]
    C[Client developers] -->|Issues and PRs| G
```

One operator runs the pilot. The client relationship describes existing issues and pull requests on GitHub, not permission to touch their repositories. Demonstrate the client roles with two synthetic missions. Client access to a read-only review area via Cloudflare is a later possibility, not a route to the controller. Adding a mission does not invite anyone.

## What runs where? · C4 containers

These are applications and data stores, not a requirement for a separate service per box. The protected executor can be an existing trusted facility. Arrows show the named interaction, not a transfer of the caller’s permissions.

```mermaid
flowchart TD
    O[Operator] -->|Asks| P[Pi CLI in checkout]
    P -->|Reads| R[Versioned recipe and contracts]
    P -->|Requests| L[Delivery pipeline]
    L -->|Submits| E[Protected executor]
    O -->|Approves| E
    E -->|Verifies| R
    E -->|Records| I[Private installation records]
    E -->|Deploys| S[Roam controller]
    O -->|Private browser| S
    S -->|Keeps sessions| D[Controller store]
    S -->|Scoped work| W[Mission worker]
```

The assistant explains a plan and reports observations. It cannot authorize execution. The executor takes the approved revision from a trusted source, not commands or binaries from a writable working tree. It can provision workers only for a separately authorized addition. The pipeline can pause for the operator to complete a sign-in or other private enrollment step. It verifies the result before continuing. No privileged executor or management connection belongs in a mission.

## Continuous delivery

[One delivery path](../../decisions/0014-deliver-factory-changes-through-a-pipeline.md) supports three operations. Pi can run the planning stage locally without cloud access. Before the first live operation the operator establishes the protected execution and approval path independently of Roam. A pipeline run can finish without the initiating chat. The pipeline coordinates the steps; it does not give a build job the executor’s credentials.

1. **Prepare.** For each submitted release candidate, automatically assemble the exact factory software, platform versions and definitions. Test the combination and the proposed transition in isolation. Keep the results tied to immutable artifact identities. Enrollment instead checks the requested workspace against the verified running release; it does not build a new controller.
2. **Decide.** Show what passed, failed or is still unknown. Evaluate changes to the pipeline under the prior trusted rules. Independent review, approval to integrate code and permission to change a specific installation are separate decisions. A green build or merge grants no live authority.
3. **Apply and verify.** The protected executor checks the approved inputs against the current target and uses the tested artifacts without rebuilding them. Record the run and observed outcome outside the installation, including failed and interrupted operations. A private run record must distinguish ready to release, authorized, applied and verified.

The existing [publication workflow](../../.github/workflows/publication.yml) screens proposed Git changes. It does not deliver releases. We have not selected a runner or hosting service for the pipeline.

Use the factory’s own pipeline as a reference implementation for client work. Reuse steps a client needs, such as verifying that the artifact deployed is the one tested. Adapt them to the client’s existing system. Never share deployment authority or assume permission to release a client application.

**Test delivery on command:** leave a passing candidate undeployed. From a fresh session, identify the tested artifacts and the intended installation. With current checks and explicit authorization, deploy those artifacts without rebuilding. Repeat with the installation changed in the meantime: the old plan must stop. Automating the final command would be a separate decision, not a consequence of passing this exercise.

## First deployment target

```mermaid
flowchart TD
    A[Operator devices] -->|Private HTTPS and WebSockets| T[Tailscale access]
    T -->|Roam sign-in| V[GCP Linux VM running Roam]
    V -->|Session state| D[Persistent disk]
    V -->|After enrollment| F[Factory development environment]
    V -->|Later| B[Synthetic client A environment]
    V -->|Later| C[Synthetic client B environment]
```

Start with one always-on Compute Engine VM. Try 2 GiB as a sizing hypothesis, not a limit: the [footprint screen](../../notebook/entries/2026-12-25-roam-footprint.md) measured only a short interval. Favor a familiar host over the cheapest option. Tailscale Serve is the preferred operator route. Restrict device access, verify the exact allowed host, keep Roam sign-in and block public fallback. There are **zero** worker connections at first deployment. Each later branch represents separate execution, not necessarily an always-running VM. Development workers are not a client’s staging or production environment.

### The trust boundary that matters

A shared controller means shared custody of conversations, model traffic, privileged plugins and installation backups. An agent’s commands may be remote while its session process runs on the controller. A project name, a default folder and a private browser route cannot enforce mission isolation. The [gap analysis](../../notebook/entries/2026-12-25-roam-deployment-gaps.md) found both a local fallback path and cross-session messaging permissions.

Before enabling engineering work, remove controller execution and unnecessary inherited tools and connections. Prove the effect with authorized controls and enforced denials, including indirect paths. Scope each assignment within its mission. A worker for factory development has no release, policy or live administration authority. Give it a separate copy, not the trusted deployment checkout. Evaluate proposed changes under the prior approved rules. Apply [containment](../../decisions/0006-contain-agent-execution-through-infrastructure.md), [independent review](../../decisions/0002-validate-artifacts-at-handoff.md) and [publication controls](../../decisions/0007-review-public-changes-before-integration.md) to its output.

If a mission cannot accept shared custody, use a separate installation or decline it. If any required denial fails, stop sharing; a separate controller still needs its own authority checks. Neither a provider’s marketing nor a passing synthetic trial authorizes real onboarding.

## What must survive replacement?

The [bootstrap decision](../../decisions/0013-bootstrap-outside-the-installation.md) removes a circular dependency. It does not make a running installation disposable. This is the proposed allocation of responsibility; recovery remains unproven.

| Asset and custodian | Where it lives | What to check before relying on recovery |
|---|---|---|
| Reviewable intent, examples and infrastructure definitions · maintainers | Approved Git revision; synthetic examples only | A new operator can identify the contract and reproduce the plan from that checkout. |
| Identity, revocation and emergency administration · operator | Protected provider accounts and recovery material outside agents and the installation | The operator can revoke the runner, regain control without Roam and rotate credentials. Do not copy sign-in links into records. |
| Resource bindings, approvals, limits, attempt history and infrastructure state · executor | Protected private store outside Roam and workers; treat state and saved plans as sensitive | Reconcile with provider inventory after a lost response. Restore the record independently; block mutation on uncertainty. |
| Enrollments, sessions and controller data · operator | Persistent disk and separate protected backup; recovery key held separately | Restore a populated controller in isolation. Check identities, access and session evidence before allowing effects. A restart is not a restore. |
| Code, uncommitted work and evidence · mission operator | Git plus permitted private checkpoints and receipts off the worker | Replace the worker; compare revision, index, working tree and allowed untracked inputs. Passing tests alone can miss lost staging intent. |

The operator establishes the first trusted executor and private approval path **outside** the agent’s account. Before any live run demonstrate that neither checkout code nor the running factory can use its identity, change its policy, read its state or impersonate the approver. Establish a separate way to revoke access. The executor technology and recovery procedure are open. If those prerequisites are absent, stop at planning.

## Updating an installation

**Proposed third capability.** Deploy establishes an installation. Add enrolls a mission. [Update](capabilities_spec.md#update-a-factory-installation) moves the same installation between [factory releases](../../domain/glossary.md#core-loops--architecture). Keep the last verified release and attempt history outside Roam from the first deployment. In particular, an approved deployment of A is not permission to replace B with A later. Check that at the protected executor, not just in newer Pi instructions.

Start with a factory-only change on the same Roam version. Exercise a platform-only change and then a combined change. The two versions can advance independently. A combined update is one reviewed transition, not two simultaneous writers. If it needs intermediate versions, validate their compatibility before use. A runtime or plugin change may migrate stored data. [Roam 1.11.0 backup rules](https://github.com/earendil-works/pi/blob/v1.11.0/apps/roam/plugins/backup/README.md) describe a backup that follows those changes, not an automatic pre-migration restore point. Before attempting such a transition, demonstrate restoration of an independent pre-change copy with the compatible release and external effects blocked. Reinstalling an older executable is not data recovery.

## Build in this order

| Next decision | Evidence to get | What changes the path |
|---|---|---|
| Can the operator plan from the checkout? | [Fresh-session comparison](../../notebook/experiments/roam-deployment-plan.md) using the real Pi CLI and no cloud access | If it invents inputs or relies on chat history, repair the repository contract before adding execution. |
| Can we safely apply a reviewed plan? | Choose one infrastructure engine and protected execution path. Test altered inputs, simultaneous requests, lost acknowledgments and revoked approval with fixtures first. | No independently enforced limits or durable reconciliation: no paid run. |
| Can we use an empty controller? | Separately authorize a bounded live trial. Test origin denial, two devices, restart and repeat deployment. Measure peak memory and full cost. | Private entry, availability or identity fails: repair before workers. |
| Can we add the factory once? | Try one isolated worker with a harmless factory change. Compare Daytona with a native integration only if enrollment or containment blocks progress. | Missing developer capability or excess authority: stop and test the smallest alternative. |
| Can we update the factory we control? | With the Software Factory enrolled, compare a verified release change, a lost acknowledgment and a stale deployment request. | If the active version, preserved work or effective access is uncertain, keep work paused. |
| Can we safely share? | Add two synthetic missions, check all six directions, overrun containment, revocation and preservation on rerun. | No real client until custody, scoped access, offboarding, backup and recovery have been exercised and authorized. |

### Agent handoff

Work one agreed criterion at a time. At each consequential design change, ask Opus 5.6 for a concrete wrong outcome the draft still permits. Use only an authorized review route; keep the critique private, report a missing review and resolve gaps against the human intent. This is the review arrangement for this effort, not a dependency of deployed factories. At handoff use a fresh independent reviewer with the exact candidate, contract and evidence under the [implementation spec](../implementation_spec.md). Record which promise changed, the counterexample and what now distinguishes the right behavior. A critique is not a verdict, and a verdict is not approval to integrate or spend.

The [earlier cloud trial](../../notebook/experiments/roam-cloud-factory.md) describes useful controls for two-device work, losses, cleanup and cost. Its provider-specific setup and any prior permissions do **not** transfer. Write the applicable live brief and agree on spend, location, data, lifetime, cleanup owner and fixed stop conditions first. Do not use automation to silently roll back migrated data. Keep customer-facing access, autonomous commissioning of work from events, selective migration and a second runtime out of the initial demonstration.
