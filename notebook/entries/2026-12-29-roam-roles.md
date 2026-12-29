# Does an agent hierarchy need a matching deployment?

2026-12-29 · **Not by itself.** In a discussion about onboarding agents as employees, the operator asked whether adding a chief of staff between a person and several project teams meant installing another Pi Roam. Our working answer is to try a chief of staff, project coordinator and developer on one disposable Roam installation before adding another controller. This is a design proposal, not a result from running that hierarchy.

## Who needs to see what?

A chief of staff might tell the operator that a release needs a decision. The project coordinator can assemble the evidence. A developer can run tests on the assigned worker. Knowing that a decision is due doesn't require a shell on the controller, the developer's credentials or the authority to approve the release.

[Roam sessions and subagents](https://github.com/earendil-works/pi/blob/v1.11.0/apps/roam/plugins/subagents/README.md) and [messages between sessions](https://github.com/earendil-works/pi/blob/v1.11.0/apps/roam/plugins/agent-to-agent/README.md) give us a place to try these roles. They don't establish isolation. In the [offline machine check](2026-12-27-roam-grants.md), agents in private workspaces still inherited access to the controller. Only after removing both inherited machine grants did each agent have access to just its assigned machine in that check.

Choose deployments by who can administer the systems and whose information can safely share a host. If two clients can't share custody of histories or credentials, separate their controllers even if one person manages both. If sharing is permitted, [test access and denial](2026-12-24-roam-authority.md#where-to-resume) through Roam and the workers, including for subagents. A coordinator needs separate authorization to relay even a summary between clients.

## What made the role worth trying?

[Anthropic's employment study](https://www.anthropic.com/research/employment-at-anthropic) describes one engineer using a chief of staff to triage agent requests. [METR observed](https://metr.org/blog/2026-12-22-anthropic-control-assessment/#agent-ensembles) a coordinator **per group of agents**, typically associated with a project. Neither shows that every person benefits from a dedicated agent.

[Ray Amjad pairs an agent with a decision board](https://github.com/ray-amjad/chief-of-staff). That suggests a competing explanation: the useful part might be seeing outstanding decisions in one place. In [ParallelPilot](https://arxiv.org/abs/2609.33113), 16 participants handled more short coding tasks with planning, logging and a dashboard, without a significant gain in perceived control. That comparison didn't isolate the value of an agent.

## What to try next

As in the [earlier handoff discussion](2026-12-29-hybrid-factory.md#where-to-resume), wait until we can provision and remove a disposable copy of the factory. Verify isolation and confirm the trial scope first. Don’t use live sessions or client data. Keep the interface fixed. Give one operator comparable batches of synthetic decisions in the same inbox. Compare a fixed ordering with an agent grouping and prioritizing the requests. Keep every request and its evidence visible. Compare operator time per accepted result, missed decisions and time blocked. On a tie keep the simpler inbox. If the agent hides a decision or crosses an access boundary, stop.

Keep worker lifetimes the same in that comparison. In a separate rehearsal of client onboarding, compare a returning agent with a fresh one using the same synthetic handoff. Can each resume without losing a decision or repeating an action? Replacing a [development machine](2026-12-24-roam-worker-recovery.md) is a different test. Neither the choice of sandbox provider nor a future built-in sandbox settles how long an agent should keep its context.
