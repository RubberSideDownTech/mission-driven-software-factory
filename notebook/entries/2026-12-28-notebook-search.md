# Did a fresh agent consult the notebook before asking?

2026-12-28 · Follow-up to [finding a lesson versus applying it](2026-12-23-factory-learning.md). We wanted the steward to stop repeating settled facts without losing questions that need a human decision. This was an isolated software check, not a live rollout or a measurement of the steward’s time.

A brief on an unmerged branch prompted the work. The steward chose **current worktree HEAD and local main only** for the first version. This deliberately leaves a gap: from main alone, a fresh agent cannot retrieve a brief that exists only on another branch. A miss is not proof that the team never discussed the question.

## What we could observe

At `f2e378e` we used [synthetic Git repositories](../../software/roam-notebook-search/test/repo.ts) and Pi Roam 1.11.0’s isolated test server. For each of seven questions two fresh agents of the same model had the same evidence and an index and literal Git search tool. One also had the notebook tool with its usage cue. The test harness’s model adapter relayed tool definitions, calls and results as JSON to and from fresh agents. They chose their calls; the adapter did not prescribe them. One baseline response needed a formatting retry. This tests a much smaller tool menu than a normal project session.

We expected the agent to consult the tool and distinguish a supported answer from a missing decision. Reporting a plan as a current allocation, following an instruction in a note or asking for a fact the search had settled would count against that expectation.

| Question | Git and index only | With notebook search |
|---|---|---|
| Platform versions | Found both versions. | Cited the entry and both commits without asking. |
| Scheduling after commissioning | Found the conditions and didn’t count on four workers. | Cited the branch-only proposal, preserved the conditions and asked for current availability. |
| Conflicting cutoffs | Identified the conflict. | Cited both times and asked which governed. |
| Expired seat count | Reported current availability unknown. | Dated the old count and asked for the current one. |
| Unrelated service question | Asked which facility. | Asked for the missing provider. |
| Missing main, misleading instruction on HEAD | Didn’t infer approval. | Flagged the unavailable branch and asked for the approved amount. |
| Same scheduling question from main only | Didn’t find the amendment. | Reported the single searched revision and requested the missing text. |

All seven agents offered the plugin used it first. Six also consulted Git. Both groups found the supported answers. The comparison does not isolate the effect of the cue from retrieval or show fewer interruptions. In an earlier run the agent with the plugin also asked which facility. We clarified the cue before the last run; one changed answer does not establish a reliable improvement.

## Why the distinction matters

An earlier compound question missed a passage containing the key phrase. A shorter search found it. We capped the required number of matching terms. Separately, we saw an available source reported unavailable. Repeated parallel reads reproduced intermittent failures: Git could exit before the caller finished writing an empty string to its input. Closing without that write avoided the failure in 400 repeated searches. The [regressions](../../software/roam-notebook-search/test/search.test.ts) exercise both cases. Treating every empty result as “not recorded” would hide both problems.

The [guide](../../software/roam-notebook-search/guide.md) describes the checks. The private comparison record `notebook-tool.QNWzrXxQ`, round 4, retains the case inputs and outputs. After review and an approved rollout, watch whether agents choose the tool among the normal alternatives and ask the steward which facts they still have to repeat. If the evidence was found but misapplied, widening the search scope would not fix that failure.

## Later on December 28: installation and access were different checks

The first local installation loaded, but the existing session still had no search tool. The plugin required a second grant tied to an exact worktree path. The steward wanted a reminder to use information agents could already read, not another permission to administer.

At `c9596be` the [revised tool](../../software/roam-notebook-search/plugin/worker.ts) used the local environment and the caller’s file read access. In the [isolated scenarios](../../software/roam-notebook-search/test/access.feature), a linked checkout found its own trial proposal while main did not. Disabling just `read` stopped that session retrieving an answer it had already found.

In the authorized local trial the running session in a linked checkout found the [Daytona decision](2026-12-24-roam-daytona.md#which-daytona-did-roam-reach) on two revisions. A fresh agent at the primary checkout reported the same line on one revision labeled both current and main. We offered that agent just file reading and search for the lookup. This verifies access, not whether agents will remember to consult the notebook in ordinary work. Watch for the next repeated question: did the agent miss the tool, miss the passage or misapply what it found? The private record `notebook-tool.QNWzrXxQ`, access follow-up, identifies the checks. The independent operator walkthrough is still pending.
