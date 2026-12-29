# What should a Software Factory run tell us?

2026-12-29 · Design discussion and source inspection. We sketched a Pi Roam plugin with synthetic examples. No plugin, live run or compatibility test resulted from this work.

**Start with the run, not the orchestrator.** The operator wants people and agents to refer to the same execution by a unique ID. In the first sketch the operator had to choose between SCB and Fabro IDs. Neither choice fit: the next job might be implementing a story or triaging an incident. The assembly line determines what starts and ends a run. The work item, the line definition and an execution of that definition answer different questions.

## Did the caller get the work?

Suppose Fabro reports success. Can a caller use the resulting source? At `5f14cd8`, the [plain-doer graph](../../software/available-assembly-lines/plain-doer/task.fabro#L4-L9) prepares the task, runs the doer and seals the source. The [launcher](../../software/available-assembly-lines/plain-doer/launcher.ts#L481-L492) still has to collect it. If the copy fails, the [attempt can report failure without a snapshot](../../software/available-assembly-lines/plain-doer/launcher.ts#L560-L571). This is a possible path through the code, not an incident we observed.

A person looking at a green workflow and an agent reading the failed handoff could give opposite answers about the same work. Keep both facts. Likewise, the [earlier Roam report](2026-12-24-building-through-use.md#what-changed-while-we-used-it) showed why a pending verdict establishes neither failure nor worker activity. A last observation needs a time and a source.

## What can we reuse?

- [Peter Bell](https://www.linkedin.com/pulse/prediction-2027-rise-software-factory-peter-bell-coxbc/) argues for deterministic coordination of code, agent and human steps. [Warp Blueprints](https://docs.warp.dev/factories/blueprints/) let workers interpret transition conditions and keep a running job on its original definition. We could let a reviewer judge the work while code enforces what may happen next. A [recorded check isn't necessarily a gate](2026-12-27-composing-a-handoff.md).
- [Open Factory Spec v0.2.0](https://github.com/warpdotdev/open-factory-spec/blob/131a6e04ef01c287967a0470a55a9cf48b05b907/SPEC.md#L190-L225) requires one effective foreman. A blueprint's leaf stages have prompts. We haven't established how to preserve the plain doer's scripted steps without introducing agent discretion. The spec describes definitions and execution rules; we found no common interface there for listing active runs. [Imports can track a branch](https://github.com/warpdotdev/open-factory-spec/blob/131a6e04ef01c287967a0470a55a9cf48b05b907/SPEC.md#L139), so identifying the root revision alone may not tell us what ran.
- [Portainer for Pi Roam](https://rcarmo.github.io/pi-roam-plugins/plugins/portainer/) previews a selected resource before sharing it with an agent. For a run, we'd share its ID and observation time, not private logs. A reference [doesn't grant access](../../decisions/0006-contain-agent-execution-through-infrastructure.md).

## Where to resume

1. **Observe one run.** Trace a plain-doer request through the launcher. Identify who issues the factory run ID, where authorized callers discover it and which records distinguish a delivered result, a failed handoff and lost contact. If two cases look identical, fix the missing evidence before designing a status label.
2. **Check the same answer in both places.** Draft a read-only story for a Runs pane and an agent tool. Could both identify the same run, its definition, current or last known step and outcome? Try an unfamiliar line without editing either view. Keep Fabro details available for diagnosis, not required of callers. [Replaceability](../../decisions/0010-define-abstractions-by-what-their-users-rely-on.md) is the goal, not a second engine today.
3. **Decide how to describe a line.** Map the scripted steps, agent work and handoff before adopting, extending or translating a blueprint format. Keep permission to start work separate from visibility. Before enabling starts, revisit the [lost reply](2026-12-27-roam-retries.md#what-the-factory-still-has-to-decide): can we find an accepted attempt without launching another, and stop if we cannot establish whether the request was accepted?

Keep two discovery questions apart. An upstream tool might help experts say **what to build**; the [minimum handoff](2026-12-27-roam-handoff.md) remains open. To learn **how work repeats**, people and agents could reconstruct a [workflow from authorized records](2026-12-17-evidence-assisted-eventstorming.md) and check with the operator whether a repeated handoff needed judgment. That could inform a draft line assembled from [existing machines](../../decisions/0012-favor-composition.md), not automatic adoption. Defer experiment management: first learn which observations a separate consumer needs.
