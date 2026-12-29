# What could we reuse when setting up Agent IT for another client?

2026-12-29 · First disposable Google Cloud trial, through 13:28 UTC. **We could give an agent enough authority to provision a test server without giving it control of the network. We have not shown that the server ran Roam or that this setup isolates clients.**

## Where the handoff happened

We wanted to exercise the factory CLI directly against a real provider. The operator set up a dedicated project and service account. A 24-hour grant covered managing VMs and disks and inspecting the network. The operator needed a separate permission to issue short-lived credentials for that account. The first request to impersonate it failed. Granting the operator that permission on the account fixed issuance. The CLI did not get the operator’s login.

The first authenticated `./factory doctor` found no VMs or disks and stopped with a generic error. Separate provider reads found the proposed network and subnet missing. We changed the diagnostic and added a regression example. The next live check named the subnet and region, without assuming that every failed read means “not found.”

The operator created the network, an IPv4 subnet and firewall rules. We checked the effective rules: deny unsolicited ingress, allow outbound TCP on ports 80 and 443 and deny other outbound traffic covered by those rules. The same CLI candidate now passed preflight. We did not give the agent firewall administration or attempt an unauthorized change.

## What the CLI demonstrated

- One `./factory deploy` requested a disposable two-vCPU VM with a 30 GB boot disk, no attached service account and startup instructions for Roam 1.11.0. Google returned a warning and acknowledged creation. A separate provider read showed a running VM, a fixed deletion time about 20 minutes after the request and boot disk auto-delete enabled.
- From a fresh extraction of the same candidate, we ran `./factory status` three times against the same VM. We changed only the **expected** deletion time, first using the actual time, then one minute earlier, then restoring it. Results: match (exit 0), deadline mismatch (3), match (0). Each read found one VM and one disk. No change to the VM was needed to test that distinction.
- The 43 passing Cucumber scenarios used a substitute for the cloud CLI. They covered failures such as losing the reply after creation. We did not induce that failure on Google Cloud. Neither the substitute nor a matching VM proves successful guest startup, persistence after restart or private browser access.

This was an exploratory run with synthetic work, not a containment test. The operator allowed a one-hour credential accessible to processes sharing the development account. That is an exception to [credential isolation](../../decisions/0006-contain-agent-execution-through-infrastructure.md), not a reusable client setup. The operator agreed to monitor budget alerts. Neither alerts nor the CLI’s choices of count and size were hard provider limits. At this checkpoint deletion and final charges were still unverified.

For authorized follow-up, the private December 29 deployment record identifies the candidate by Git tree `1fc8d3b7` and retains the preflight, create, provider inspection and three status results. The implementation was not on the public main branch. Check post-deadline VM and disk inventories separately from billing before closing the trial.

## Reuse the request, not the grant

The missing subnet made the distinction in [Agent IT](../../domain/glossary.md#human--agent-authority) concrete. **The operator established what the agent could do. The agent created the resource.** The operator wanted to make that setup faster across clients. We did not measure setup time or try a second client.

Our next question is whether we can describe what a task needs once, then compare that request with each client’s approved limits and actual permissions. For example:

| Shared request | Synthetic client A | Synthetic client B |
| --- | --- | --- |
| Run one disposable test server for up to 20 minutes | Permits one for 30 minutes. Request 20, not 30. | Permits inspection only. Report the missing grant before creating anything. |

A declaration would describe needs, **not confer access**. Reuse the task description, not client identities, credentials or exceptions. Show which limits infrastructure enforces, which are only monitored and which cannot be verified. Keep the format and provisioning tool open until we know which differences matter.

The [earlier machine-grants check](2026-12-27-roam-grants.md) found unexpected inherited access even when sibling machines were excluded. Before using client data, compare the complete effective permissions with the intended ones. Require a working authorized operation and an enforced denial across two synthetic clients, including for a subagent. A missing target or a voluntary refusal is not a denial. If setup is faster but access crosses clients, it failed. The [controller rehearsal](2026-12-24-roam-authority.md) remains separate from a successful VM launch.
