# What should we try next?

We want to help mission teams learn whether software improves outcomes for people. Our first research question is narrower: **what is the least engineering work needed to turn an idea into correct software that remains easy to understand and change?**

Start with [the SCB laboratory](../software/scb-problem/README.md) and [one doer](../software/available-assembly-lines/plain-doer/README.md). The [first experiment](experiments/commission-scb-lab.md) checks whether a fresh analyst can reconstruct a trial before we publish a baseline.

**Next decision:** Which failures in the [plain-doer calibration](entries/2026-12-28-scb-plain-doer.md) warrant a change to the way we build software? Start with the existing evidence. The [live checks](entries/2026-12-27-scb-readiness.md) did not establish readiness for a new comparison.

## What we learned before publication

These lessons come from private trials. We’re starting a fresh public evidence record.

- Record a wrong solution, an interrupted evaluation and a missing verdict separately. An analyst recovered scores but needed other records for retries and billing. Mark missing usage as unknown and distinguish subscription access from API pricing.
- A reviewer can reject a story for formatting while overlooking the behavioral mistake. Test the reason for a verdict, not just its label. See the [story handoff](../stories/story_spec.md#identity-and-handoff).
- Verify worker isolation and disposal before scaling.

## Follow an investigation

The dated notes preserve questions and sources from before publication. The December 19 syntheses revisit those private accounts. Use them to choose the next investigation.

| If you need to decide… | Start here |
|---|---|
| What did one plain doer solve, and what would repeating the run tell us? | [Results across 36 problems](entries/2026-12-28-scb-plain-doer.md) |
| What does a passing diagnostic tell us about the last code? | [Analysis baseline](entries/2026-12-28-scb-analysis-baseline.md) · [Final code and proposed retries](entries/2026-12-28-scb-final-code.md) |
| Which mistakes did the analysis tests miss? | [Same total, wrong attempts](entries/2026-12-28-scb-analysis-discrimination.md) · [The other checkpoint was always 11 ms](entries/2026-12-28-scb-time-layers.md) |
| Can types prevent an invalid handoff? | [Who can supply the next checkpoint?](entries/2026-12-28-scb-checkpoint-construction.md) · [What a grader receipt can establish](entries/2026-12-28-scb-receipt-discovery.md) |
| Could we grade TypeScript submissions with the same behavioral tests? | [Proposed compatibility checks before comparing methods](experiments/scb-typescript-correctness.md) |
| Did correcting the grading environment change what passed? | [Calibration brief](experiments/scb-sol-medium.md) · [Same submissions, different grades](entries/2026-12-26-scb-regrade.md) · [Who chose the blocked path?](entries/2026-12-26-scb-write-contract.md) |
| Can a clean build replace private grading packages? | [Offline installation and storage checks](entries/2026-12-26-scb-offline-build.md) |
| Would downloading dependencies on the worker simplify grading? | [Who needs network access?](entries/2026-12-26-scb-network.md) |
| Could CI eliminate repeated grader transfers? | [Which image becomes the snapshot?](entries/2026-12-26-scb-image.md) |
| Did a time limit actually stop grading? | [Late, stopped or never observed?](entries/2026-12-26-scb-time.md) |
| What survives controller loss? | [Interrupted attempts and ambiguous worker release](entries/2026-12-26-scb-interruption.md) |
| Does a stopped run need a recovery command? | [Manual handoff with fresh operators](entries/2026-12-26-scb-manual-handoff.md) · [Whole synthetic trials without worked answers](entries/2026-12-27-scb-handoff.md) |
| Can an analyst detect a changed archive? | [Identical reports from different evidence](entries/2026-12-26-scb-archive.md) |
| Who decides whether a setup warning changes a grade? | [Benchmark grading and measurement integrity](entries/2026-12-24-benchmark-grading.md) |
| Can we trust a decision reviewer’s pass? | [Decision lab: what we measured and where to resume](entries/2026-12-22-decision-lab-handoff.md) |
| Can we switch from Pi CLI to Roam? | [First launch and recovery checks after a rebuild](entries/2026-12-22-pi-roam.md) |
| What can the factory repo bootstrap for Roam? | [Compatibility, live configuration checks and the first owner sign-in](entries/2026-12-24-roam-bootstrap.md) |
| Can Roam coordinate work on separate machines? | [Isolation, recovery and idle costs](entries/2026-12-23-roam-control-plane.md) · [Proposed two-device rehearsal](experiments/roam-remote-workspace.md) |
| Is a persistent Roam controller with replaceable workers viable? | [Session conclusion](entries/2026-12-24-roam-decision.md#session-conclusion-which-part-is-viable) · [One-setup handoff and costs at one, five and ten environments](entries/2026-12-24-roam-decision.md) |
| How should a new session use Pi Roam for factory work? | [One failure, two reports and what must survive a change of controller](entries/2026-12-27-roam-handoff.md) |
| What should Roam coordinate, and who can authorize it? | [Claude trial, controller isolation and factory upgrades](entries/2026-12-24-roam-authority.md) · [Current subscription permission for pairing](entries/2026-12-27-claude-pairing.md) |
| Can a client agent use more machines than intended? | [Private workspaces, inherited grants and missing rules](entries/2026-12-27-roam-grants.md) |
| Which notebook entry applies now? | [Follow later instructions without losing earlier evidence](entries/2026-12-27-reading-the-notebook.md) |
| What would prove the factory can run without my workstation? | [Browser preflight](entries/2026-12-24-roam-cloud-trial.md) · [Cloud acceptance checks](experiments/roam-cloud-factory.md) · [What a restart and passing tests missed](entries/2026-12-24-roam-offline-rehearsal.md) |
| Can Fabro use more workers without Daytona? | [Provider compatibility, credits and the Docker alternative](entries/2026-12-28-scb-orchestration.md) |
| Which Daytona should we use? | [Roam experiments on v2 (.com); existing Fabro and SCB runs on v0 (.io)](entries/2026-12-24-roam-daytona.md) |
| Can we recover work after deleting a worker? | [Trial plan](experiments/roam-daytona-v2.md) · [Restored edit, regional placement and cost](entries/2026-12-24-roam-worker-recovery.md) |
| Will the next agent clean up without a reminder? | [What we removed, what we kept and how to check the new instruction](entries/2026-12-23-cleanup.md) |
| Can a fresh agent use what the last one learned? | [Four kinds of learning, where to look and what to test next](entries/2026-12-23-factory-learning.md) |
| What should the research assistant bring to the steward? | [Second-brain research and implementation handoff](entries/2026-12-22-second-brain.md) |
| Can we discover requirements by changing a UI during use? | [What changed over three versions](entries/2026-12-24-building-through-use.md) · [Why try Pi Roam before Rex?](entries/2026-12-23-agentic-surfaces.md) |
| Can we trust this comparison? | [What crossed a checkpoint?](entries/2026-12-19-lab-evidence.md) · [When should infrastructure change?](entries/2026-12-19-execution-and-recovery.md) |
| Is another constraint worthwhile? | [Minimum sufficient constraints](entries/2026-12-16-minimum-sufficient-constraints.md) · [What escaped review?](entries/2026-12-19-review-effectiveness.md) · [Proposed paired comparison](experiments/compose-review-loops.md) |
| Who or what should do a check? | [Choosing compute](entries/2026-12-14-choosing-compute.md) · [Helping the writer or the reviewer?](entries/2026-12-19-specification-effectiveness.md) |
| What must survive a rewrite? | [Find a counterexample](entries/2026-12-14-properties-and-counterexamples.md) · [Stories as changes](entries/2026-12-14-stories-as-deltas.md) · [Compare regeneration approaches](entries/2026-12-14-stories-and-regeneration.md) |
| Which handoff should we automate? | [Trace a correction](entries/2026-12-19-reconstructing-agent-work.md) · [Challenge the timeline](entries/2026-12-17-evidence-assisted-eventstorming.md) · [When does an event warrant work?](entries/2026-12-17-event-driven-software-factory.md) |
| Did a retry start new work? | [What survived a restart and what a request ID missed](entries/2026-12-27-roam-retries.md) |
| Can an agent assemble a reliable handoff? | [The word counter that wasn’t a gate](entries/2026-12-27-composing-a-handoff.md) |
| What would tell us a change helped? | [Decisions, actions and feedback](entries/2026-12-18-decisions-actions-and-feedback.md) · [Knowledge worth reusing](entries/2026-12-19-assembly-line-knowledge.md) |

**Next three documentation changes:** [Do reviews make instructions clearer or just longer?](entries/2026-12-20-review-and-hedging.md) Compare first drafts with the changes reviewers request.

## Questions to revisit after the baseline

- Which [Lean and XP practices](../domain/references.md#lean-experimentation-process-control--organizational-learning) address properties of software, which address human limitations, and what new practices do agents make practical?
- Does a structured story prevent more errors than a clarified idea? Does adding independent review justify its whole-task cost? Change one thing at a time.
- Does settled-agent feedback change the next action, repeat known problems or miss defects caught at handoff? Does keeping implementation code free of comments help maintainers or just move ambiguity elsewhere? These are local trials, not requirements for benchmark subjects.

Write [observations](entries/entry_spec.md) and [predictions](experiments/experiment_spec.md) separately. Follow the [public evidence boundary](../decisions/0007-review-public-changes-before-integration.md). Pi’s settled-run reviews are advisory; use `/review-notebook` or `/review-experiments` to reassess a collection.
