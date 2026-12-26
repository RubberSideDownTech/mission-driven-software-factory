# Can one operator build two client applications and the factory on one Roam server?

25 December 2026 · Factory `f6df2da`, Pi Roam 1.11.0 · Gap analysis, not deployment approval

**Try one private controller with three sibling Coding projects and three independently isolated development environments. Start with synthetic work.** The first question isn't whether we can create three projects. It's whether we can add the third without giving any agent access to the other two or to its own controller. This includes agents developing the factory.

The operator wants to build from a browser without depending on an open workstation. Clients keep their own development tools and collaborate through GitHub. No client sign-ins are needed for the first installation. A mission can span several repositories and services; a Coding project supplies a starting folder, not a security perimeter.

## What can share a server?

```text
Operator browser → private HTTPS and WebSockets → Roam sign-in
                                                   │
                                One controller, three projects
                                ├─ Client A → SSH → worker A
                                ├─ Client B → SSH → worker B
                                └─ Factory  → SSH → factory worker

Outside engineering accounts: provisioning, credential mediation,
review and integration controls, protected checkpoints and recovery.
```

The [session runner](https://github.com/earendil-works/pi/blob/v1.11.0/apps/roam/plugins/runner/README.md) stays on the controller. [SSH](https://github.com/earendil-works/pi/blob/v1.11.0/apps/roam/plugins/ssh/README.md) moves file and command operations, not the conversation. Tool results can enter sessions and model requests. One owner, trusted server code and whole-installation backups mean shared custody even with isolated workers. Confirm each mission permits that custody, processing location, providers, retention and recovery. **If not, split installations or do not onboard.** No permission test can settle that choice.

## What we have and what is missing

| Area | Reuse or configure | Gap before relying on it |
|---|---|---|
| Fresh controller | The [local installer](../../.devcontainer/install-pi-roam.sh) pins Roam. The [devcontainer](../../.devcontainer/devcontainer.json) starts Fabro, not Roam. The [Roam CLI](https://github.com/earendil-works/pi/blob/v1.11.0/apps/roam/README.md) supports named instances, configuration checks and supervision. | **Build** a release recipe for a dedicated Linux host, not a copy of the devcontainer. Pin the OS image, Node (at least 26.15.1), resolved package inputs and policy. Use a non-root service, boot supervision, persistent private state and separate trusted administration. No client checkout, project setup or cloud management keys on the controller. |
| Private entry | [Local browser checks](2026-12-24-roam-cloud-trial.md) exercised two access checks with a synthetic proxy. | **Integrate** private admission, exact hostname, TLS and WebSockets. Protect the first owner link from logs. Verify a fresh authorized browser, an excluded identity and no direct public route. Host configuration via `pi.json` failed live in the [bootstrap trial](2026-12-24-roam-bootstrap.md); plan an owner step. |
| Controller policy | Linux device policy in root-controlled `/etc/pi/pi.json` can restrict plugin sources and require or deny plugins. Instance `pi.json` supports selected settings. | **Configure and verify** effective settings, loaded plugins and actual access after readiness, restart and upgrades. A successful offline parse or running server is insufficient. A [server plugin](https://github.com/earendil-works/pi/blob/v1.11.0/apps/roam/plugins/chrome/README.md) can access the whole Pi. Keep additions out until required. |
| Add a mission | Stock [projects](https://github.com/earendil-works/pi/blob/v1.11.0/apps/roam/plugins/coding/README.md), settings, SSH, [providers](https://github.com/earendil-works/pi/blob/v1.11.0/apps/roam/plugins/providers/README.md) and session defaults. | **Document and check** an owner-assisted procedure. No complete project/SSH enrollment manifest or CLI found in the shipped schemas and command list. Host trust is a human step. Do not put mission-specific connections or model grants at Global. |
| Build software | Reuse Git, ordinary CLI checks, project prompts and skills. [Earlier trials](2026-12-24-roam-bootstrap.md) distinguish standalone checks from Pi CLI extensions. | **Integrate** one versioned worker recipe per app and one for the factory. Identify repositories, test commands, services, approved outbound routes, resource limits, dependencies and a safe proof change for each. Neither client stack was inspected. A sibling checkout does not inherit factory skills. |
| GitHub and review | Roam has diffs and [local review threads](https://github.com/earendil-works/pi/blob/v1.11.0/apps/roam/plugins/vcs/README.md). | **Integrate** mediated, task-scoped repository access. Enforce protected paths and check the complete candidate outside the doer. Require independent review, pre-disclosure screening and human approval of the exact revision before integration. A factory worker proposes the next release; it cannot change the live controller, its own gates or deployment policy. Test upgrades separately under the approved release. |
| Recovery | [Worker replacement](2026-12-24-roam-worker-recovery.md) recovered one captured edit while the controller survived. [Roam backup](https://github.com/earendil-works/pi/blob/v1.11.0/apps/roam/plugins/backup/README.md) covers the Pi, not project files on workers. | **Prove** populated restore on another host with effects blocked. Protect recovery key material separately or reauthorize. Preserve allowed work outside both machines, including [staging intent](2026-12-24-roam-offline-rehearsal.md). Match attempts to provider inventory before retry. A new empty installation is not a restore. |
| Unattended work | Session input with a request ID is illustrated in [Roam recipes](https://github.com/earendil-works/pi/blob/v1.11.0/apps/roam/docs/recipes.md). | **Defer for first interactive build.** No turnkey recurring GitHub observer found. For the first unattended slice, observe only: identify repository and revision, last successful sync, gaps and acknowledgements. Distinguish no activity from a failed observer. A deduplicated message cannot prove a paid launch occurred once. |

## Two checks that changed the onboarding recommendation

I inspected the installed package and ran isolated checks on Linux with Node 26.15.1, an empty inherited environment and Node permissions allowing reads of relevant plugin sources, not network or writes. No server, identity, real mission data, model, SSH endpoint or cloud resource participated. The private research session retains the inputs and output summaries. To retrace, use the following fixtures on the 1.11.0 sources.

**1. Do separate project names fence messages?** The [contract](https://github.com/earendil-works/pi/blob/v1.11.0/apps/roam/plugins/agent-to-agent/contract.ts) seeds a shared network. Direct TypeScript import under `node_modules` failed. I used Node's `stripTypeScriptTypes` in memory and called [inboxState and decide](https://github.com/earendil-works/pi/blob/v1.11.0/apps/roam/plugins/agent-to-agent/rules.ts) for two distinct live sessions, no explicit inbox setting. I expected an open peer on the same network to admit all three actions, a separate network to refuse them, and an outstanding reply grant to permit only a reply. The results matched.

| Target relative to caller | Send | Read answer | Stop |
|---|---|---|---|
| Same network, open | Start | Start | Start |
| Different network, open | Refused | Refused | Refused |
| Different network, open, prior grant | Reply | Refused | Refused |
| Same network, private session | Refused | Refused | Refused |
| Different network, private session, caller Admin there | Start | Start | Start |

`Start` is the rule's permission to initiate that action, not a delivered message. No Admin or grant unless noted. The check assumes an enabled caller tool and supplied facts; it doesn't exercise the broker. Start without cross-session messaging. As expected, among 44 shipped plugin manifests no retained `requires` referenced `pi.agent-to-agent`, `pi.mcp`, `pi.radius` or `pi.ports` when omitting those four together. That makes a minimal profile worth testing, not proof it boots. Keep in-session subagents distinct from cross-session messaging. Revisit each omitted integration only when a task requires it.

**2. Does a remote default prevent a local start?** I ran the installed [startLocation](https://github.com/earendil-works/pi/blob/v1.11.0/apps/roam/plugins/sessions/start-location.ts) using Node's experimental VM modules with synthetic imports: agent maker, no explicit choice, a remote folder preset, `work` granted only to the listed machines and a fake scratch path. As predicted, remote alone or both grants selected the remote folder. Controller alone selected **controller scratch**. With no grants the result was `nowhere` (no machine). This tests selection when permission is missing, not a network disconnect or actual permission enforcement.

The [project constructor](https://github.com/earendil-works/pi/blob/v1.11.0/apps/roam/plugins/coding/project.ts) resolves its initial machine in the parent. A machine defined only inside the new project cannot be that initial selection. Try creating an empty project with a harmless placeholder folder, **no sessions or model access**, then add its SSH host inside it, verify its fingerprint independently and change the defaults. Disable `This device` there before work. [Machine rules](https://github.com/earendil-works/pi/blob/v1.11.0/apps/roam/plugins/environments/README.md) grant agents Work even at Viewer; device policy alone doesn't restrict `This device`. Verify each mission's effective access before enabling a scoped model. If enrollment requires exposing mission credentials globally, stop and reconsider the route.

## What must be repeatable?

Keep the **shared release** (versions, service definition, nonsecret policy, verification checks) separate from a **private mission inventory**. A proposed inventory row binds a stable mission identifier to its project, allowed repositories and revisions, worker and expected host identity, starting folder, build and test recipe, approved tools and model destinations, access limits and recovery owner. Reference protected credentials; never store their values in the recipe. Keep actual resource IDs, checkpoint locations, human confirmations and verification results in a protected installation record outside the workers and controller. Adding a client should not require editing the factory runtime.

## What would justify starting real work?

1. **Rebuild twice, then rerun in place.** Compare two clean installations of one reviewed release by versions, applied policy and effective behaviour, not generated identities. A rerun must preserve enrollment, history and operator settings; report drift, missing expected state or ambiguity without recreating resources. Keep install, add mission, upgrade and restore distinct. Record human steps.
2. **Add one synthetic mission, then two more.** Repeat the same private inventory and enrollment procedure. Re-adding a mission must not duplicate it; conflicting bindings must stop. Require a fresh main agent and subagent in each project to edit and test their own fixture. For each of the six directed cross-mission pairs, prove target availability independently and require enforced denial of files, histories, tools, credentials and messages. Check controller access, alternate routes and grant changes too. Repeat on restart and restore. A refusal by a model isn't evidence. A crossing stops sharing.
3. **Demonstrate the handoff.** On all three synthetic projects, deliver a small reviewed change from the browser. Reject a protected-path change and a factory candidate attempting to change live controls. Rehearse loss and revocation, including existing processes and connections. Obtain separate authorization and verify each actual build recipe before admitting client data. Follow [DR-0006](../../decisions/0006-contain-agent-execution-through-infrastructure.md), [DR-0007](../../decisions/0007-review-public-changes-before-integration.md) and the [authority handoff](2026-12-24-roam-authority.md).

**Next decision:** is a repeatable owner-assisted installation with pre-provisioned SSH workers a useful first milestone? It avoids writing a privileged plugin or worker manager before learning whether stock Roam suffices. It still costs setup per mission and does not demonstrate unattended provisioning. Preserve the [two-device cloud test](../experiments/roam-cloud-factory.md), its authorization and spending prerequisites, separate worker and controller losses, non-replay and settled costs. No provider selection, client access or live deployment follows from this analysis.

## Can a local container rehearse installation?

26 December 2026 · Follow-up, source inspection only. [rcarmo/pi-roam-sandbox](https://github.com/rcarmo/pi-roam-sandbox/tree/47bfa9d141eba5ffeeaa0cad6d6fdc41c899ea75) offers a smaller place to examine persistence before a cloud trial. Its [Compose definition](https://github.com/rcarmo/pi-roam-sandbox/blob/47bfa9d141eba5ffeeaa0cad6d6fdc41c899ea75/compose.yaml) mounts a persistent home. Its [Caddy test](https://github.com/rcarmo/pi-roam-sandbox/blob/47bfa9d141eba5ffeeaa0cad6d6fdc41c899ea75/test-caddy.sh) restarts the service. Restarting it does not establish that a replacement container can reopen the same work.

The [README](https://github.com/rcarmo/pi-roam-sandbox/blob/47bfa9d141eba5ffeeaa0cad6d6fdc41c899ea75/README.md) says anyone reaching the default listener gets owner access. Optional client certificates still admit each accepted device as the same owner. The [image recipe](https://github.com/rcarmo/pi-roam-sandbox/blob/47bfa9d141eba5ffeeaa0cad6d6fdc41c899ea75/Dockerfile) fetches current software at build time. Pinning the repository alone does not fix the installed release.

**Possible later use:** can we reopen a synthetic item after replacing the container with the same reviewed image and retained home, but not with a fresh home? This could inform persistence work, not verify GCP deployment, private Roam sign-in, mission isolation or backup recovery. No image was built or run. Before any trial, review the build inputs and agree on a separate brief and authorization. Use an isolated disposable host with no real credentials, shared homes, host Docker socket or forwarded ports. Keep this off the path to the [first planning exercise](../experiments/roam-deployment-plan.md).
