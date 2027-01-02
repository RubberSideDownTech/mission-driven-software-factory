# What should we try next?

We want to help mission teams learn whether software improves outcomes for people. Our first research question is narrower: **what is the least engineering work needed to turn an idea into correct software that remains easy to understand and change?**

Start with [the SCB laboratory](../software/scb-problem/README.md) and [one doer](../software/available-assembly-lines/plain-doer/README.md). The [first experiment](experiments/commission-scb-lab.md) checks whether a fresh analyst can reconstruct a trial before we publish a baseline.

**Next decision:** Can we trust the report after a clean rebuild? Start with the [SCB commissioning handoff](entries/2026-12-22-scb-commissioning.md) and the [operator walkthrough](entries/2026-12-19-steel-thread.md).

## What we learned before publication

These lessons come from private trials. We’re starting a fresh public evidence record.

- Record a wrong solution, an interrupted evaluation and a missing verdict separately. An analyst recovered scores but needed other records for retries and billing. Mark missing usage as unknown and distinguish subscription access from API pricing.
- A reviewer can reject a story for formatting while overlooking the behavioral mistake. Test the reason for a verdict, not just its label. See the [story handoff](../stories/story_spec.md#identity-and-handoff).
- Verify worker isolation and disposal before scaling.

## Follow an investigation

The dated notes preserve questions and sources from before publication. The December 19 syntheses revisit those private accounts. Use them to choose the next investigation.

| If you need to decide… | Start here |
|---|---|
| Did the right work happen next? | [Review, delivery and publication signals](entries/2026-12-29-workflow-signals.md) |
| What must survive a change of SCB workers? | [Grades, evidence, recovery and the provider boundary](entries/2027-01-02-resuming-scb.md) |
| When should a conversation lead to action? | [Explore or deliver](entries/2026-12-31-explore-or-deliver.md) · [A comment, a council and a customer awaiting help](entries/2027-01-02-conversation-handoffs.md) |
| Can we trust a decision reviewer’s pass? | [Decision lab: what we measured and where to resume](entries/2026-12-22-decision-lab-handoff.md) |
| Can we switch from Pi CLI to Roam? | [First launch and recovery checks after a rebuild](entries/2026-12-22-pi-roam.md) |
| Where should we run Roam now? | [One laptop, two mobile devices and the client boundary](entries/2026-12-31-roam-laptop.md) · [Cloud and upgrade lessons to keep](entries/2026-12-31-roam-deployment-lessons.md) |
| What can the factory repo bootstrap for Roam? | [Compatibility, live configuration checks and the first owner sign-in](entries/2026-12-24-roam-bootstrap.md) |
| Can Roam coordinate work on separate machines? | [Isolation, recovery and idle costs](entries/2026-12-23-roam-control-plane.md) · [Proposed two-device rehearsal](experiments/roam-remote-workspace.md) |
| Is a persistent Roam controller with replaceable workers viable? | [Session conclusion](entries/2026-12-24-roam-decision.md#session-conclusion-which-part-is-viable) · [One-setup handoff and costs at one, five and ten environments](entries/2026-12-24-roam-decision.md) |
| How should a new session use Pi Roam for factory work? | [One failure, two reports and what must survive a change of controller](entries/2026-12-27-roam-handoff.md) |
| Did the caller get the work when Fabro succeeded? | [Software Factory runs: what to show in Roam and what remains open](entries/2026-12-29-software-factory-runs.md) |
| When is a pair of reviews enough to continue? | [A misleading message, three notations and the limits of a routing check](entries/2026-12-31-orchestration-handoff.md) |
| What should Roam coordinate, and who can authorize it? | [Claude trial, controller isolation and factory upgrades](entries/2026-12-24-roam-authority.md) |
| Can a client agent use more machines than intended? | [Private workspaces, inherited grants and missing rules](entries/2026-12-27-roam-grants.md) |
| Can one project lose access without affecting another? | [What two synthetic repository checks left open](entries/2026-12-29-repository-discovery.md) |
| Where could we save human effort between a story and a PR? | [OpenFactory and Devfire](entries/2026-12-31-story-to-pr.md) · [What to notice during client handoffs](entries/2026-12-31-client-handoffs.md) |
| When should the client inner loop stop and ask? | [One promise, two loops](entries/2026-12-31-client-inner-loop.md) · [Verification research settled for now: what would reopen it?](entries/2026-12-31-client-inner-loop.md#what-would-reopen-the-investigation) |
| What would prove the factory can run without my workstation? | [Browser preflight](entries/2026-12-24-roam-cloud-trial.md) · [Cloud acceptance checks](experiments/roam-cloud-factory.md) · [What a restart and passing tests missed](entries/2026-12-24-roam-offline-rehearsal.md) |
| Which Daytona should we use? | [Roam experiments on v2 (.com); existing Fabro and SCB runs on v0 (.io)](entries/2026-12-24-roam-daytona.md) |
| Can we recover work after deleting a worker? | [Trial plan](experiments/roam-daytona-v2.md) · [Restored edit, regional placement and cost](entries/2026-12-24-roam-worker-recovery.md) |
| Will the next agent clean up without a reminder? | [What we removed, what we kept and how to check the new instruction](entries/2026-12-23-cleanup.md) |
| Can a fresh agent use what the last one learned? | [Four kinds of learning, where to look and what to test next](entries/2026-12-23-factory-learning.md) |
| Why did the agent ask again? | [What search can miss, how a citation disappeared and when to revisit the handoff](entries/2026-12-31-notebook-search-handoff.md) |
| What should the research assistant bring to the steward? | [Second-brain research and implementation handoff](entries/2026-12-22-second-brain.md) |
| Can we discover requirements by changing a UI during use? | [What changed over three versions](entries/2026-12-24-building-through-use.md) · [Why try Pi Roam before Rex?](entries/2026-12-23-agentic-surfaces.md) |
| Can an expert challenge the choices in a domain interview? | [A missing action, a mistaken premise and a question that stayed open](entries/2026-12-28-domain-interview.md) |
| Can we trust this comparison? | [What crossed a checkpoint?](entries/2026-12-19-lab-evidence.md) · [When should infrastructure change?](entries/2026-12-19-execution-and-recovery.md) |
| Is another constraint worthwhile? | [Minimum sufficient constraints](entries/2026-12-16-minimum-sufficient-constraints.md) · [What escaped review?](entries/2026-12-19-review-effectiveness.md) · [Proposed paired comparison](experiments/compose-review-loops.md) |
| Who or what should do a check? | [Choosing compute](entries/2026-12-14-choosing-compute.md) · [Helping the writer or the reviewer?](entries/2026-12-19-specification-effectiveness.md) |
| What must survive a rewrite? | [Find a counterexample](entries/2026-12-14-properties-and-counterexamples.md) · [Stories as changes](entries/2026-12-14-stories-as-deltas.md) · [Compare regeneration approaches](entries/2026-12-14-stories-and-regeneration.md) |
| Which handoff should we automate? | [Trace a correction](entries/2026-12-19-reconstructing-agent-work.md) · [Challenge the timeline](entries/2026-12-17-evidence-assisted-eventstorming.md) · [When does an event warrant work?](entries/2026-12-17-event-driven-software-factory.md) |
| Did a retry start new work? | [What survived a restart and what a request ID missed](entries/2026-12-27-roam-retries.md) |
| Can an agent assemble a reliable handoff? | [The word counter that wasn’t a gate](entries/2026-12-27-composing-a-handoff.md) |
| What could we reuse instead of building a dashboard or interview tool? | [Kurowire’s grid](entries/2026-12-29-kurowire.md) · [Ultimate’s question cards and delivery queue](entries/2026-12-29-ultimate.md) |
| When should a conversation become a line? | [Working hypothesis](entries/2026-12-29-hybrid-factory.md) · [Proposed routing comparison](experiments/hybrid-handoff.md) |
| What would tell us a change helped? | [Decisions, actions and feedback](entries/2026-12-18-decisions-actions-and-feedback.md) · [Knowledge worth reusing](entries/2026-12-19-assembly-line-knowledge.md) |

**Next three documentation changes:** [Do reviews make instructions clearer or just longer?](entries/2026-12-20-review-and-hedging.md) Compare first drafts with the changes reviewers request.

## Questions to revisit after the baseline

- Which [Lean and XP practices](../domain/references.md#lean-experimentation-process-control--organizational-learning) address properties of software, which address human limitations, and what new practices do agents make practical?
- Does a structured story prevent more errors than a clarified idea? Does adding independent review justify its whole-task cost? Change one thing at a time.
- Does settled-agent feedback change the next action, repeat known problems or miss defects caught at handoff? Does keeping implementation code free of comments help maintainers or just move ambiguity elsewhere? These are local trials, not requirements for benchmark subjects.

Write [observations](entries/entry_spec.md) and [predictions](experiments/experiment_spec.md) separately. Follow the [public evidence boundary](../decisions/0007-review-public-changes-before-integration.md). Pi’s settled-run reviews are advisory; use `/review-notebook` or `/review-experiments` to reassess a collection.
