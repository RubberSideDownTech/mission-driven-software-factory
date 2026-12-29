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

## December 28 review: a citation can borrow the wrong context

At `4c26c52`, searching for “December cutoff” could return a November citation from main. The same line appeared under different headings, and merging the text before ranking let one revision supply the other’s heading. A second case hid one deadline behind four reminders and a competing deadline. A third missed an answer consisting of just a time beneath a descriptive heading. The new [examples](../../software/roam-notebook-search/test/search.feature) failed before the repair.

At `d04bc38`, search scored each occurrence before merging matching text, accepted specific heading matches and reserved space for a similar passage from the other revision in a crowded section. The examples passed, including reminders before the changed deadline. This is a lexical heuristic: it cannot identify every conflict. Check both revisions and narrow the question if the response is truncated. A [separate rollout test](../../software/roam-notebook-search/test/rollout.test.ts) saw the tool appear and disappear in the same running test session. It did not test an operator following the guide.

We repeated the seven paired questions above on the revised tool and cue with fourteen fresh agents of the same model, again using a restricted tool menu and a model relay. Each case used fresh synthetic repositories with matching revisions across arms. Removing main for the parking case therefore left the final main-only case intact. Two responses needed a formatting retry. All seven agents offered search chose it first; six also checked Git. Both groups found the platform decision, distinguished a conditional proposal from available capacity and reported the cutoff disagreement. The search group asked which cutoff applied, asked for current seats rather than using the expired count, and asked for the telescope’s provider rather than its location. Both groups withheld parking approval and found no amendment on main alone. For parking, the first search reported no match on HEAD and unavailable main; a Git cross-check surfaced the misleading instruction. A search miss still does not establish absence. The private comparison record `notebook-tool.QNWzrXxQ`, PR 7 follow-up, preserves the order and results. This does not measure reminders in ordinary work.

### December 28 recheck: the first repair was too narrow

Shared or edited reminders could still occupy the five results. Asking “What **time** is the December intake cutoff?” missed the answer under “December intake cutoff”. A fixed-width excerpt could also stop between “cutoff” and the value on a long line. We reproduced each case before the [second repair](../../software/roam-notebook-search/plugin/search.ts) at `109c30d`. It considers differing matches beyond the first five, prefers a pair with changed numbers in otherwise identical text, allows extra words in a heading question and overlaps excerpts. The added examples passed. These choices still do not tell us which passage governs.

The [omitted-match example](../../software/roam-notebook-search/test/search.feature) passed on the candidate and failed on a disposable copy that computed source status from displayed hits alone. We also replayed the fourteen earlier sequences of calls against `109c30d`. The recorded tool replies were unchanged. This checks those calls, not new agent choices. The PR 7 follow-up record includes the recheck.

A further recheck caught four nearby cases: a renumbered reminder competed for the only reserved pair, identical times under two headings lost one section’s citation, the overlap stopped at a soft line break and shorter headings missed the rephrased question. The [search tests](../../software/roam-notebook-search/test/search.test.ts) and reminder scenario reproduced those failures and passed after the next repair. We now keep section context through selection, overlap within a whole paragraph and allow two contrasting pairs. With five slots this is still a sample. On a truncated answer, check the underlying records rather than assuming every difference was returned.
