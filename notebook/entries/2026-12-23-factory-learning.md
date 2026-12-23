# Can a fresh agent use what the last one learned?

2026-12-23 · Follow-up to the [second-brain research handoff](2026-12-22-second-brain.md). The steward wants to stop being the person who remembers what every agent learned. No memory system was built or compared today.

**Hypothesis:** If fresh agents can find and apply relevant lessons, they will complete more useful work between avoidable human interventions without sacrificing correctness, maintainability or safety. Longer unattended runs alone would not count. Neither would skipping a required approval.

## What prompted the question

During worktree cleanup the steward remembered a laboratory merge. Which laboratory? The SCB merge (`cff033c`) was on `main`. The decision lab had taken that version of `main` into its own branch (`d61e152`), not the reverse. Its commissioning work (`73b7ef8`) reached `main` later in `e2d8311`. Inspect the parents with `git show -s --format='%h %p %s' cff033c d61e152 e2d8311`.

We consulted private session history to recover why the work paused. Git alone could settle the merge direction. The [decision lab handoff](2026-12-22-decision-lab-handoff.md) already explained the research question. We may need a better way to find and check existing evidence, not more writing. This one incident doesn't tell us how much supervision a different approach would save.

## What would the next agent need?

These are four ways to use existing artifacts, not a proposal for four new stores. One artifact may serve more than one purpose.

| Kind of learning | Question a fresh agent needs to answer | Where to look today | Example of using it |
| --- | --- | --- | --- |
| Episodic — experience | What happened, and under what conditions? | Dated notebook entries, Git history and, where authorized, private agent traces | Check which branch received a merge rather than relying on a session summary. |
| Semantic — understanding | What do we think is true, and where might it fail? | Glossary, notebook syntheses and the rationale in decision records | Explain why a reviewer's pass need not mean the revised document preserved the original intent. |
| Procedural — practice | What should I do differently because of that lesson? | Accepted decisions and specs, skills, prompts, tests and automated gates | Score the final document separately from the reviewer that accepted it. Use a repeatable check where a mistake can be detected mechanically. |
| Prospective — unfinished work | What remains open, and what should trigger the next action? | Stories, experiment briefs, notebook handoffs and the [notebook index](../index.md) | Distinguish merged software from a clean rebuild that still needs verification. |

The [fixed comparison](2026-12-22-compare-decision-workflows.md) illustrates the difference between recording and applying a lesson. A reviewer accepted a weaker policy. A later agent that can recount the incident remembers it. An agent that checks the final policy against the original agreement uses it. A stale lesson applied to the wrong task can make the result worse.

## Where to resume

Ask the steward for the last few times they had to repeat something the factory already knew. For each, identify what the agent needed, where it was recorded and what action would have changed. Distinguish a missing fact, a fact the agent never found and a fact it found but misapplied. If the real blocker was a new human decision, don't treat it as a memory failure.

Pick one recurring case. First see whether a fresh session can handle a related, unseen task using today's repository. Compare that with the smallest change suggested by the failure: a better pointer, a short lesson with its limits, or a check. Hold the model, permissions, task difficulty and acceptance criteria comparable. Count reminders, repeated mistakes and human minutes per independently accepted result, including time spent maintaining the lesson. Watch for hidden rework and unsafe actions. If the agent already succeeds, or upkeep costs more time than it saves, look for a different bottleneck before building anything.

**Still open:** May an investigation end with dated notes, or must someone reconcile new evidence with a maintained synthesis? [DR-0008](../../decisions/0008-match-evidence-to-the-decision-and-the-claim.md) governs the evidence for a claim. It doesn't require a wiki. Revisit the proposed obligation if fresh agents repeatedly miss a change in understanding despite finding the relevant records. No new decision or directory layout was adopted.

**Deferred, not rejected:** The proposed research briefing and draft DR-0011 were not adopted. Return to [the original walkthrough](2026-12-22-second-brain.md) when we know which failure to address. Keep the useful test: start manually without a reading list, account for existing knowledge, prioritize work within subscription limits and show what changed, why it matters and the smallest practical test. Distinguish outside claims from local observations and an interrupted search from no new evidence. Let the steward challenge a conclusion. In a fresh session, introduce a conflicting source and see whether the agent preserves both accounts, explains the disagreement and changes its recommendation when warranted. Track what the steward actually tried. Discovery and scheduling can wait if the immediate problem is applying what we already know.
