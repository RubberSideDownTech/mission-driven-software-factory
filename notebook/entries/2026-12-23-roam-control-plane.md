# Can one Pi Roam coordinate work without hosting client code?

2026-12-23 · Infrastructure research and operator interview · Factory baseline `ed316ca`, Pi Roam and pi-env 1.11.0. **Proposal, not a deployment decision.** No cloud resources were provisioned and no client workload was tested.

**Try one dedicated Linux VM for Roam, with no client checkouts, and one separately provisioned machine for a synthetic project.** First prove private browser access, bounded remote work and recovery over ordinary SSH. Then substitute a hibernating boxd machine. If Roam cannot keep an agent off the server or out of another project, stop before introducing client data. [First rehearsal](../experiments/roam-remote-workspace.md).

## What the operator needs

One operator wants to start work in a browser, leave, and inspect the result from another device without an IDE or an always-on laptop. Keep engineering history available when development compute sleeps. Support a monorepo or several repositories and services needed for the same change. Devcontainers solved local setup; preserving that mechanism is optional. Start with one writer per environment. Revisit parallel workers when waiting or interference costs human attention.

Keep valuable unfinished work recoverable now. Move toward disposable workers as deliberate checkpoints can replace them. No recovery interval was agreed. Later, customers should be able to watch demos or brainstorm directly with a limited agent. Asynchronous customer access, notifications and event-driven commissioning aren't prerequisites.

## What changed our starting point

The [earlier handoff](2026-12-22-pi-roam.md) explored one Roam per devcontainer. A subsequent local session received the factory instructions and four skills. Roam's template code recognized nine prompts. A temporary commented TypeScript fixture passed Roam's write tool but failed the factory checker. The CLI Firecrawl extension wasn't offered; a session-scoped hosted MCP connection with browser sign-in returned a public search and a page scrape. Neither restart nor rebuild recovery was demonstrated.

So don't move the existing container wholesale. It couples the server, CLI histories, credentials and tools under one OS account. More importantly, moving the **folder** doesn't move the **agent runtime**:

- [Roam's runner](https://github.com/earendil-works/pi/blob/v1.11.0/apps/roam/plugins/runner/README.md) forks session workers on the server. [SSH](https://github.com/earendil-works/pi/blob/v1.11.0/apps/roam/plugins/ssh/README.md) puts pi-env on the remote machine for file operations, commands and terminals. Remote tool results still return to Roam and may enter model context.
- The [server's local control socket trusts its OS user](https://github.com/earendil-works/pi/blob/v1.11.0/apps/roam/README.md). In the local session, agents had Work on This device and inherited plugin controls, port forwards and agent messaging. [Machine access](https://github.com/earendil-works/pi/blob/v1.11.0/apps/roam/plugins/environments/README.md) can follow even a Viewer role for agents. Selecting SSH as the default is not revocation.
- The [Dev Container specification](https://containers.dev/implementors/json_reference/#lifecycle-scripts) allows `initializeCommand` on the host. Run even repository setup on the isolated machine, never on Roam.

[LangChain's sandbox-as-tool pattern](https://www.langchain.com/blog/the-two-patterns-by-which-agents-connect-sandboxes) trades network round trips for separate lifetimes. [OpenAI](https://developers.openai.com/api/docs/guides/agents-api/environments/security) and [Anthropic](https://www.anthropic.com/research/how-we-contain-claude) motivate external credential mediation and limiting allowed operations. The [CaMeL abstract](https://arxiv.org/abs/2503.18813) suggests checking data flows at tool boundaries: an agent reading private code and calling a public search tool could disclose it without the workspace making any outbound connection. None establishes containment here.

## Proposed boundaries

```text
Operator browser -> Tailscale Serve -> dedicated Roam VM -> approved model
                                         |          |
                             project SSH |          +-> restricted recovery storage
                                         v
                              isolated project machine
                              checkout(s), builds, tests
                                         |
                              permitted services only
```

1. **Operator.** Use [Serve, not Funnel](https://tailscale.com/docs/features/tailscale-serve), a neutral hostname allowed by Roam, MFA, [device approval](https://tailscale.com/docs/features/access-control/device-management/device-approval) and explicit [grants](https://tailscale.com/docs/features/access-control/grants) replacing broad access. Restrict administration separately. Block direct public access to Roam and SSH on both IP families. Keep Roam sign-in. Test browser reconnect and off-device recovery before depending on it.
2. **Server.** Start with a patched, supervised, non-root service and persistent encrypted storage, not a Docker host. Treat the host, runtime and installed plugins as trusted infrastructure; treat model decisions, repository content and tool output as untrusted. An OS-level compromise of this shared server could expose every hosted project. A client requiring protection from that failure needs separate custody or no onboarding.
3. **Project.** Disable This device for engineering agents, expose only that project's machine and restrict alternate paths: [cross-session messaging](https://github.com/earendil-works/pi/blob/v1.11.0/apps/roam/plugins/agent-to-agent/README.md), forwarding, server-side programs, inherited tools, model destinations and management. Keep public research separate. Check effective permissions for fresh sessions and subagents, not just the settings page. No provisioning rights for agents. Enforce [DR-0006](../../decisions/0006-contain-agent-execution-through-infrastructure.md) outside the model.
4. **Execution.** A project can share a machine only across work with compatible permissions. Use a separate machine when they differ, including blind reviews. Rebuild from a versioned recipe and verify readiness. Scope Git rights to the task; mediate authentication outside the guest. A host-bound secret hides a value, not the authority of an API call. Preserve human-only files, independent handoff and [exact-revision approval](../../decisions/0007-review-public-changes-before-integration.md) with protected integration and disclosure controls. Don't assume CLI guards or advisory reviews migrated.

## What could rule out boxd?

[Ordinary machines can reach peers by default](https://docs.boxd.sh/guides/vm-to-vm). Use [isolation at creation](https://docs.boxd.sh/use-cases/sandboxes) and [first-boot egress restrictions](https://docs.boxd.sh/guides/egress-allowlist). Even isolated machines retain SSH and an [automatic HTTPS proxy](https://docs.boxd.sh/guides/https) that can publish a dev server. Require [proxy authentication](https://docs.boxd.sh/guides/proxy-sign-in) before boot and verify every route. That still leaves a public endpoint. For private-only ingress, confirm [organization-wide Tailscale](https://docs.boxd.sh/guides/tailscale) with boxd and restrict who can reach the proxy. Don't assume the operator's Serve setup covers workers.

Try a [machine-specific SSH token](https://docs.boxd.sh/guides/mobile) in Roam's server-side SSH vault, not a fleet login on the guest. Confirm the assigned port, host fingerprint, pi-env installation, reconnect and revocation of existing connections separately. [Machine specs](https://docs.boxd.sh/guides/machine-specs) and [Docker support](https://docs.boxd.sh/guides/run-docker) are promising, not proof of a working recipe.

**Idle is the economic risk.** Using the installed pi-env `sshArguments` for a synthetic host with empty SSH config, local OpenSSH `ssh -G` reported `serveraliveinterval 15`, strict host checking and no agent forwarding. No connection was made. Compare [pi-env source](https://github.com/earendil-works/pi/blob/v1.11.0/packages/env/src/ssh.ts#L131) and [Roam's password connection](https://github.com/earendil-works/pi/blob/v1.11.0/apps/roam/plugins/ssh/master.ts). [boxd](https://docs.boxd.sh/guides/suspend-resume) defaults to hibernating after four hours without network traffic, not CPU inactivity. A retained connection might keep it awake; a quiet build might freeze. We don't know which traffic reaches the meter. Prefer explicit operator sleep after checkpointing until measured.

## Evidence must outlive execution

Keep authorized operational history by project. Central private research is preferred **only with permission**. Exclude opt-outs and unknown permissions from analysis, including indexes and derived datasets. Record project, task, attempt, contract and candidate revisions, environment, review and interruptions with permitted evidence. Give researchers only authorized selections, not server access. Publication is a separate decision.

[Roam search](https://github.com/earendil-works/pi/blob/v1.11.0/apps/roam/plugins/search/README.md) indexes user and assistant text, not a complete tool trace. [Backup](https://github.com/earendil-works/pi/blob/v1.11.0/apps/roam/plugins/backup/README.md) is Pi-wide, not selective; in 1.11.0 the UI cannot newly enable it. Deletion can propagate. Don't use a backup as a research archive. Prove independent, consistent restore including configuration, session stores and separately protected vault recovery material. Protect unfinished changes and valuable data outside the guest; hibernation isn't recovery. Reconstruct [one correction](2026-12-19-reconstructing-agent-work.md) before scaling. If operational co-storage, provider processing, regional requirements or deletion obligations are incompatible, research filtering alone won't suffice.

## Cost and alternatives

Illustrative USD list rates at reading, not measurements or a budget. [DigitalOcean](https://www.digitalocean.com/pricing/droplets) and [Lightsail](https://aws.amazon.com/lightsail/pricing/) list 2-vCPU, roughly 4 GB Linux options at $24/month. Add one [Tailscale Standard](https://tailscale.com/pricing) seat at $8, not the noncommercial Personal plan. **$32/month fixed** before backups, models, transfer, taxes and project machines. Measure memory under concurrent sessions. [Powering off a bundled Droplet doesn't stop billing](https://docs.digitalocean.com/products/droplets/details/pricing/); destroy the temporary test machine after evidence recovery.

At [boxd rates](https://boxd.sh/pricing), 20 GiB written for 730 hours plus 80 running hours averaging 0.2 active vCPU and 2 GiB active RAM costs about $4.39; $1.40 if hibernated throughout, $28.70 if running throughout at that load. Excludes any private networking surcharge. [Daytona](https://www.daytona.io/docs/en/ssh-access/) is a fallback if sleep fails; test renewal of its expiring SSH access before switching. Avoid making server availability depend on the same experimental sleep path.

Defer [Radius](https://github.com/earendil-works/pi/blob/v1.11.0/apps/roam/plugins/radius/README.md) versus [Cloudflare Access](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/self-hosted-public-app/) until a synthetic guest can see only a curated session. A Viewer can see more than a demo; a Participant can direct the agent. For [future events](2026-12-17-event-driven-software-factory.md), try Roam's [server input API](https://github.com/earendil-works/pi/blob/v1.11.0/apps/roam/docs/recipes.md) before adding a [second Pi Durable runtime](https://developers.cloudflare.com/agents/harnesses/pi/). A webhook can supply information, not permission.
