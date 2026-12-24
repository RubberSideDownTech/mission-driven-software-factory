# Which Daytona did Roam reach?

2026-12-24 · Follow-up to [separating Roam from project machines](2026-12-23-roam-control-plane.md).

**Use Daytona v2 (`app.daytona.com`) for the next Roam experiments. Leave Fabro and the existing [SCB runs](2026-12-22-scb-commissioning.md) on v0 (`app.daytona.io`).** The operator chose a separate organization and experimental project on v2. This is a trial, not a migration or a production hosting decision. Use only the experiment organization's available credits, with no paid overages.

The operator saw only a personal organization on `.io`, but both organizations on `.com`. That explained why we were looking at different inventories. It did **not** explain the access error below. [Daytona's migration notes](https://www.daytona.com/docs/migrate-from-v0) say some credentials sync into the default v2 project. Different domains alone don't establish isolation. Record the version, domain, connection method and kind of sandbox in future results.

## What worked on .io

We expected Roam in the existing devcontainer to run a small edit and test remotely. The requested small VM wasn't available in an eligible region. The operator instead started a US container from `daytonaio/sandbox:0.11.0` (1 vCPU, 1 GiB RAM, 3 GiB disk) and added it as a Roam [SSH host](https://github.com/earendil-works/pi/blob/v1.11.0/apps/roam/plugins/ssh/README.md) using [temporary v0 access](https://www.daytona.io/docs/en/ssh-access/).

Roam selected the remote machine, where the shell reported Linux x86-64 and the factory checkout was absent. In a temporary Git repository, Roam wrote and read a Python subtotal function. The test expected zero for an empty list and seven for `[3, 4]`. It failed with `len(items)`. After Roam edited the function to use `sum(items)`, both assertions passed and the remote Git diff showed that change.

We removed the fixture and returned the session to the devcontainer. The dashboard showed auto-delete on stop; we didn't verify deletion. This demonstrated remote work over SSH, not unattended provisioning, VM pause or the [two-device rehearsal](../experiments/roam-remote-workspace.md).

## What remains unproven on .com

We expected a [hosted MCP connection](https://www.daytona.com/docs/mcp) scoped to the new project to list its sandboxes. Roam reported connected and discovered 14 tools. The read-only `sandbox_list` call returned `NOT_FOUND`, **not an empty list**. The configured project ID matched the dashboard. Selecting the project there, replacing the connection and signing in again after dashboard logout did not resolve the error. The operator reported no new organization prompt. We couldn't verify which organization authorized the connection. No v2 sandbox was created or tested.

To retrace the check, compare the project selected in the v2 dashboard with the project parameter of `https://mcp.daytona.com/mcp?project={projectId}&api=0`, then list before creating anything. The private Roam session retains the dashboard observations, SSH checks and MCP error traces. Keep account identifiers and credentials out of the notebook.

## Later on December 24: can a local MCP server keep the key private?

We checked two things separately: whether Roam can call the [v2 CLI's MCP server](https://www.daytona.com/docs/cli/other#daytona-mcp) and whether the agent can read a saved credential. This was a local simulation, not a connection to a real sandbox.

- We checked the Linux ARM64 binary against the [2.19.0 release](https://github.com/daytona/clients/releases/tag/v2.19.0) digest and checksum file. With a temporary home, a clean environment and no credential, `daytona mcp --no-api` refused initialization. With a dummy key in the test process and `DAYTONA_V2_API_URL` pointing to a loopback fixture, Roam 1.11.0 discovered 14 tools. The fixture accepted only authenticated reads using the dummy value and returned an empty page for `/sandboxes/search`. Roam's `sandbox_list` returned zero sandboxes. The test server and files were temporary.
- Separately, `daytona login --token` with a synthetic marker and an isolated local profile saved that marker in `credentials.yaml`. Mode 0600 excluded other ordinary users, but the agent running under the same account could read the marker. A [project key](https://www.daytona.com/docs/api-keys) narrows the damage but doesn't keep a reusable key out of that account. Don't put a real key there.

The local test doesn't diagnose the hosted failure. The [2.19.0 OAuth implementation](https://github.com/daytona/clients/blob/v2.19.0/cli/internal/mcp/creds/oauth.go) can report a project access refusal on a tool call after accepting sign-in. That fits the symptoms; we don't know which code ran on the hosted service or why it returned `NOT_FOUND`.

**Before the exception:** ask provider support to check the organization and project authorization using the private failure trace. Keep the project fixed. Only reconsider the local CLI for unattended use if the key can live outside the agent's reach ([DR-0006](../../decisions/0006-contain-agent-execution-through-infrastructure.md)). Once a real project listing and the spending limit are verified, repeat the synthetic edit on v2 before testing recovery.

## Operator exception, December 24: one temporary key

The operator authorized a single exception to the credential isolation requirement of [DR-0006](../../decisions/0006-contain-agent-execution-through-infrastructure.md) for this v2 trial. A process under the devcontainer account may be able to read the project key while the local server runs. A hidden prompt, private socket and short expiry reduce exposure; they do not isolate processes sharing that account. This is not a change to the standing rule or evidence of production containment.

Limit the key to the dedicated experimental project, sandbox read/write/delete only and no v0 sync. The initial time limit was 24 hours. Use only synthetic work and existing credits, with no overages. No Fabro or SCB access. Enter the key privately outside Roam, never in a transcript, command argument, repository, saved CLI profile or sandbox. Verify [current key metadata](https://www.daytona.com/docs/api/daytona/api-keys) before connecting. Stop on a scope mismatch, unexpected resources or uncertain spending authority. Do not renew automatically.

The temporary launcher checks the project, permissions and expiry and serves the CLI over a local socket. Synthetic metadata checks accepted one matching case and rejected ten invalid cases. A separate socket check against a loopback service returned an empty list with 14 tools available. Neither check establishes live access.

**December 24 amendment:** With a December 25 calendar expiry, the operator's terminal reported about 39 hours remaining. The launcher refused to start. The operator extended this one exception to at most 48 hours, capped at the existing key's expiry. All other limits still apply. This was a change to the launcher, not an extension of the key itself.

Next, list the real project's sandboxes before any creation. At close, verify disposal, stop the server, remove the temporary setup and have the operator revoke the key or confirm expiry. Keep private evidence of any unresolved resources.

## Live preflight, December 24: an empty project is a result

The operator reported that the revised launcher accepted the key. Roam connected through the private socket to the local v2 CLI, discovered 14 tools and called `sandbox_list`. The live call returned zero sandboxes, total zero and no next page. Unlike the hosted connection, this route reached inventory. This was not the earlier loopback response. We changed both the credential and transport, so the result does not isolate the cause of the hosted failure.

The available tools can create and delete sandboxes but do not expose wallet settings, pause, resume or snapshot creation. The operator can check [automatic top-up](https://www.daytona.com/docs/billing#automatic-top-up) without giving the agent billing access. The [v2 recovery check](../experiments/roam-daytona-v2.md) uses a patch held outside the guest rather than relying on sleep or provider snapshots.

## December 24: the first v2 worker stopped at the network check

The operator confirmed at least $0.10 in credits and automatic top-up off. We tried the [recovery check](../experiments/roam-daytona-v2.md) from the devcontainer. The official v2 CLI created an ephemeral Linux sandbox in Frankfurt via Earth. Read-back confirmed one core, 4 GiB RAM and 10 GiB disk with matching limits, and deletion after 120 seconds idle or 180 seconds total. We didn't wait for either timer.

We requested `--block-all`. The provider reported the policy applied at the requested revision, but our checker rejected it. The check treated any extra nonempty field as a possible exception. That includes the required numeric [policy format version](https://www.daytona.com/docs/api/daytona/sandboxes). The retained summary had field names but not the values needed to rule out other causes. **We ran no guest commands.** This was a failed setup check, not evidence of open egress or failed recovery.

MCP deletion returned `deleting`. The worker disappeared from active inventory, but even a search filtered for deleted sandboxes did not return its record. A subsequent CLI lookup of the exact ID reported `deleted`. Use that positive confirmation alongside empty active inventory. The private Roam session contains the create, policy summary, deletion response, inventory checks and final lookup.

### What the time costs

The provider's start and deletion timestamps span **10.495770 seconds**. For the requested [Earth region](https://www.daytona.com/docs/regions) at 1×, [base-tier Linux prices](https://www.daytona.com/pricing) give $0.101 per core-hour plus 4 × $0.0162 per GiB-hour, or **$0.1658/hour** including free ephemeral disk. At that rate the measured interval represents about $0.00048. This is an estimate, not a wallet debit or confirmation of billable seconds. We have no settled usage reading.

[Daytona bills the higher of use and guarantee](https://www.daytona.com/docs/billing). With fixed limits equal to guarantees, an idle running hour costs as much as a busy one. At those rates, 176 running hours (8 × 22) would cost $29.18 versus $121.03 for 730 hours. These are aggregate worker hours, not a claim that one sandbox can run uninterrupted for a month. They exclude the persistent Roam host, models, builds and retained storage. We have not sized or run the existing devcontainer, which also starts local services and mounts operator state. Don't copy those mounts into a worker.

We stopped the launcher. The revised checker requires version 2 rules, explicit deny by default, no allowed destinations, no proxy or unknown fields, and matching applied and desired revisions. Two matching and twenty adverse synthetic cases behaved as expected. That fixes the known checker defect, not the missing live observation.

## December 24: what should survive a change of provider?

The operator confirmed the direction for the cloud factory: one persistent Pi Roam control plane and separate remote development environments for each customer. Daytona is the first proof of concept, not a required part of the design. The immediate question is whether another environment can continue the work, not whether it implements Daytona's API.

Keep the [recovery test](../experiments/roam-daytona-v2.md) small enough to repeat on a different provider. Hold the starting files, failing case, expected patch and read-back checks fixed. Record separately who provisioned the machine, how access was restricted, which state survived, what confirmed disposal and what was billed. The deletion search already showed why to ask for evidence of an outcome rather than prescribe a particular call. [DR-0010](../../decisions/0010-define-abstractions-by-what-their-users-rely-on.md) argues against building a common interface before a second implementation needs one.

**Recovery and customer isolation are separate decisions.** A patch restored on a fresh worker would say nothing about whether one customer's agent can select another machine, read another session or run commands on the controller. Before any client work, use [the two-device rehearsal](../experiments/roam-remote-workspace.md) with two synthetic customer boundaries. Give each customer a different synthetic marker. Test access through Roam and from the guest. For each path, show the owner can read its own marker and the other customer cannot, with a record of the denial. If the shared server cannot enforce the separation, test separate control planes rather than treating remote folders as an access boundary.

## December 24: running before policy confirmation

On the operator's restart we kept the [same shape and fixture](../experiments/roam-daytona-v2.md). The CLI returned `running` without a start timestamp. The first network check showed the expected version 2 deny-all request at revision 1 but **pending**, with no applied revision. A later sandbox lookup returned a start timestamp. We stopped before guest work, deleted the worker and did not start a replacement. The private Roam session records the create and policy summaries, empty active inventory and direct lookup of the same ID as deleted.

The new start-to-deletion interval was 2.676344 seconds. Both setup attempts together span 13.172114 worker-seconds, about $0.00061 at the rate above. Neither measured a development task.

The check sampled policy state once. We cannot say whether the policy would have taken effect, how long it would have taken or whether any traffic could pass. Do not use process readiness as permission to run guest work. The next check waits for policy confirmation on the same worker. In 26 simulated CLI sequences the revised check accepted immediate and delayed confirmation and rejected timeouts, failed or inconsistent states and unexpected rules. Each sequence invoked one simulated create. This tests the checker, not Daytona.
