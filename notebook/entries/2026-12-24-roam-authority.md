# What should Pi Roam coordinate, and who can say yes?

2026-12-24 · Architecture handoff, not an approved design.

**Keep the factory recipe in Git and try stock Roam as the operator’s interface. Before automating setup, find out whether an agent can do useful remote work without administering the controller.** An installer that reproduces the wrong permissions would make a second factory easier to start and just as unsafe as the first.

## What changed our thinking

The [worker recovery trials](2026-12-24-roam-decision.md) support a persistent controller and replaceable workers. We recovered an edit after deleting a worker, but the controller survived. The [control plane investigation](2026-12-23-roam-control-plane.md) places the agent on the server. Choosing a remote folder doesn’t revoke permission to work on that server.

The December 24 bootstrap proposal (“What can one command set up for Pi Roam?”) starts with a reproducible private install and safe rerun. A Claude critique of that proposal challenged the assumption that a single controller should serve every customer unless a denial test fails. Even if the workers are separate, one controller could still expose several customers’ histories, tools and connections.

Compare **one controller per trust boundary** with sharing. Separate instances cost more enrollments, upgrades and restores. Sharing saves that work but puts more at risk if the controller fails or is compromised. We haven’t demonstrated isolation for either arrangement. Keep the host choice open.

## What the Claude trial established

**Update, 27 December 2026:** [The operator authorized subscription use for pairing until further notice](2026-12-27-claude-pairing.md). The trial below records what we knew on 24 December.

The operator reported signing in with a Claude subscription. The usage page showed Pro. Through Pi Roam 1.11.0’s built-in Anthropic provider, Sonnet 4.6 answered an arithmetic question correctly. No additional plugin was needed. Two fresh Opus 5.6 subagents at high reasoning then critiqued measurement and the proposed Roam architecture respectively. They worked from supplied descriptions without inspecting the implementation. These were suggestions, not [independent handoff verdicts](../../decisions/0002-validate-artifacts-at-handoff.md).

Before the Opus calls we expected movement in the plan or credit meters to help identify which allowance was used. Rounding could hide small changes. The operator reported no other Claude use. In the same five-hour window the displayed session usage rose by one percentage point; the weekly percentage didn’t visibly change. A temporary usage promotion was active. The second view omitted the credit balances. The private December 24 Roam session retains the model selections, results and operator screenshots. There was no reading between calls or itemized bill to allocate usage.

The change is consistent with plan usage. It doesn’t establish the cost per task or rule out other credits. **Successful calls don’t establish permission, even for interactive use.** [Anthropic’s authentication rules](https://code.claude.com/docs/en/legal-and-compliance) restrict third-party developers from offering Claude.ai login in their applications. They distinguish this from a person signing into unmodified Claude Code. Don’t build the factory around this sign-in route. Verify authorization and billing for the intended integration separately.

## Where to resume

Before expanding the proposed `factory up` command, name who can perform three operations if the controller disappears:

- **Provision and publish.** Roam requests work. Outside the agent account, enforce customer, attempt and spending limits. Give the worker a mediated way to submit a candidate, not reusable credentials or permission to integrate it. See [DR-0006](../../decisions/0006-contain-agent-execution-through-infrastructure.md).
- **Upgrade the factory.** Try evaluating release N+1 under the approved rules of N. Review changes to the checks separately. A release shouldn’t be able to approve itself. A human verifies and [approves the exact revision](../../decisions/0007-review-public-changes-before-integration.md) independently of the controller’s display.
- **Recover interrupted work.** If a launch succeeds but its acknowledgment is lost, a restored conversation cannot tell us whether to retry. Record intent outside both machines before acting. Reconcile by attempt ID with the provider before resuming. Stop on an unknown outcome. Check [staged and unstaged work separately](2026-12-24-roam-offline-rehearsal.md), not just passing tests.

Start with a minimal private install and a synthetic access check. Confirm an authorized probe can reach each target. Then require useful edits and tests on the assigned worker while infrastructure denies the agent and its subagent access to the controller and another customer, including through messages. A refusal by the model or an unreachable target proves nothing. If access crosses customers, stop sharing. If blocking controller access breaks ordinary work, reconsider Roam’s engineering role.

A pass would justify further testing, not deployment. Manual setup can inform this check but cannot replace independent provisioning or the [two-device demonstration](../experiments/roam-cloud-factory.md): workstation off, worker and controller lost separately, no replay, and costs reconciled. Defer custom plugins until a specific missing capability blocks that workflow.
