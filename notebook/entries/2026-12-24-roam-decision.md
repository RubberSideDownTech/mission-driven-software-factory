# Can the operator walk away after one setup?

2026-12-24 · Research recommendation, not an approved architecture. The operator asked what one final intervention would let the investigation continue unattended. **There is no verified one-step handoff yet.** Another key in the current devcontainer would leave the controller, access to the provider and this agent dependent on the workstation.

[Session conclusion: which part is viable?](#session-conclusion-which-part-is-viable)

## What to keep and what to change

Keep Pi Roam as the candidate browser interface and Daytona v2 as the first execution provider. **Do not move the existing devcontainer into a cloud sandbox.** A separate worker can disappear without losing a deliberately captured edit. That is enough to continue testing disposable workers, not enough to put customer data on a shared controller.

Change the next milestone from launching another VM to demonstrating who can start it, who can reach it and who can recover it after the initiating client disappears.

| Decision | Evidence and limit |
| --- | --- |
| Keep a worker independent of its controller. | [Two live workers](2026-12-24-roam-worker-recovery.md) reproduced the same patch and passing tests. The controller stayed alive. The [local two-repository check](2026-12-24-roam-offline-rehearsal.md) showed that a combined patch can lose staged work despite green tests. |
| Keep provisioning separate from engineering. | [Filtering the MCP tool list](2026-12-24-roam-offline-rehearsal.md#which-authority-should-survive-a-worker-change) did not give us an independently scoped credential. The hosted connection failed inventory checks. The working temporary launcher was local and is gone. |
| Treat the controller as a shared trust boundary. | [Roam agents run on the server](2026-12-23-roam-control-plane.md). Separate guests do not prevent cross-customer access through tools, messages or session history. No two-customer denial test has passed. |
| Restore authority deliberately. | [Local controller replacement](2026-12-24-roam-offline-rehearsal.md#one-permitted-name-and-one-retained-browser-sign-in) preserved a host setting and apparent browser access. We have not restored a working controller, its sessions and protected credentials after host loss. |

## Proposed order of implementation

1. **Private controller only.** After verifying the previous worker access is gone, reuse the empty experimental project for the [private entry check](../experiments/roam-cloud-factory.md). Check credit headroom, automatic purchases off, permitted placement, lifecycle and cleanup first. Use a harmless page to identify the forwarded host. Require both an authenticated route and Roam sign-in. Keep the test installation independent of the existing one. If forced suspension strands the controller or private entry fails, prefer a dedicated privately reachable VM for the controller. That alternative is not a purchase authorization.
2. **Independent provisioning.** Before adding workers, give each synthetic customer its own project. Put project authority in a trusted service outside the agent and guest accounts. Bind the caller to a customer and a single attempt, not an arbitrary project parameter. Enforce placement, lifetime, network and cost limits; return access only to the assigned running worker. Test denial, lease expiry, interruption and reconciliation before allowing another create. The service and its handoff to Roam are not available yet. No broad organization key as a substitute.
3. **Prove the shared boundary or split it.** Have an authorized operator connect the model privately in the clean installation. Require positive and negative access controls through the guest and controller before commissioning work. If those controls fail, try separate controllers or stop. Do not place real customers in the trial.
4. **Perform the [operational demonstration](../experiments/roam-cloud-factory.md).** Use a new cloud session with the reviewed trial plan, not an assumption that a live conversation migrates. Demonstrate one browser commission, completion while the first workstation is off, independent review from a second device, two distinct losses and restoration without replay. Keep a protected checkpoint and usage record independent of both machines. Reconcile every resource and charge. A simulated disconnect is useful but does not satisfy the physical device test.

For another provider, repeat the same work and denial checks. Keep differences in readiness, recovery, geography and metering visible rather than promising a generic sandbox API. Neither a second cloud provider nor the long-term host has been validated.

## What concurrency could cost

Illustrative USD per month, **not an invoice**. Use the [trial's fixed shape and rates](2026-12-24-roam-worker-recovery.md#placement-changes-the-budget) for every worker. Assume US or Europe requested at 1.15×, a 176-hour work month and one controller of the same compute size at 730 aggregate running hours. That controller alone would be $139.19 in compute. It is an assumption, not measured sizing or evidence that Daytona supports an uninterrupted month.

| Available worker environments | One at a time, sharing 176 running hours | All active together, 176 hours each |
| ---: | ---: | ---: |
| 1 | $172.75 | $172.75 |
| 5 | $172.75 | $306.98 |
| 10 | $172.75 | $474.77 |

Both columns include controller compute. Calculate `(730 + total worker hours) × 0.1658 × 1.15`, rounding once. Assume no running time outside those windows for workers. The flat column is **not** a claim that keeping ten environments costs the same as keeping one. Excluded costs include persistent disk, saved memory, backup, builds, provisioning service and models. [Billing rules](https://www.daytona.com/docs/billing) distinguish stopped storage from running compute. Measure actual idle windows, recovery overhead and settled usage before choosing a sleep policy. The [earlier fixed VM estimate](2026-12-23-roam-control-plane.md) warrants comparing hosts, not a like-for-like savings claim.

**Status:** the evidence supports a smaller next test, not an operational pass. Missing live authority, a cloud session independent of the workstation, protected recovery and the operator's device test remain blockers. No production migration or integration follows from this recommendation.

## Session conclusion: which part is viable?

December 24, after the browser rehearsal. **Keep the split between a persistent Roam controller and replaceable development machines. Leave the controller host open.** We have enough evidence to continue with this design, not to rely on unattended operation. No cloud controller was deployed.

The strongest evidence is that we deleted a real [Daytona v2 worker](2026-12-24-roam-worker-recovery.md) and recovered the exact unfinished edit on another one. That went beyond [editing over SSH](2026-12-24-roam-daytona.md#what-worked-on-io): the original machine no longer existed. The local controller still held the starting files and patch. The [local browser rehearsal](2026-12-24-roam-cloud-trial.md#december-24-follow-up-two-sign-ins-on-a-local-proxy) showed a separate access check and Roam sign-in working together through HTTPS and WebSockets. It started with an already authorized local browser, so it says nothing about reaching a new cloud controller for the first time.

Three surprises change what we should require:

- **Confirm readiness and disposal independently.** A [running worker still had a pending network policy](2026-12-24-roam-daytona.md#december-24-running-before-policy-confirmation). Wait for the intended rules to apply before work. We checked reported policy, not live traffic denial. At teardown, verify deletion by ID as well as absence from active inventory.
- **Recover intent and check access.** [Both local restore methods passed the same test](2026-12-24-roam-offline-rehearsal.md), but only separate patches restored what was staged in both repositories. An old browser also appeared to stay signed in after controller state was copied. Compare the index and working files, then test which identities should still have access. Specify allowed regions before restoring: [the live replacement crossed a border](2026-12-24-roam-worker-recovery.md#placement-changes-the-budget).
- **Count operator interventions as part of the result.** One login outlasted two workers, but stopping the local launcher ended our access to the project without confirming revocation of the key. The [hosted connection](2026-12-24-roam-daytona.md#what-remains-unproven-on-com) discovered tools but could not list inventory. Another manual launch would repeat the dependency we want to remove. Test that a trusted service can reconcile an interrupted attempt without a new login or a duplicate worker.

The next decision is whether a private controller and its provisioner can operate without the initiating computer. If Daytona's private access or session limits prevent that, change the controller host before discarding the worker design. If customers cannot be kept apart through both Roam and the machines, do not share the controller. Neither alternative is proven. Keep the [full demonstration](../experiments/roam-cloud-factory.md) as the test of the combined system, including independent device evidence, controller loss and settled costs.
