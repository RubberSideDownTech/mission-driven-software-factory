# Did the grading environment change what passed?

2026-12-26 · **Yes. Retire the original grades as a baseline.** The same submissions earned five more strict solves, ten more isolated solves and 49 more core solves under the revised grading conditions. The corrected measurements support a partial internal reference, not a full SlopCodeBench (SCB) leaderboard comparison.

## What changed without another implementation?

We used [one plain doer](../../software/available-assembly-lines/plain-doer/README.md) per checkpoint, requested GPT-6 Sol Medium through a subscription and carried forward the previous graded source without grader feedback. We did not add review or repair. During the run, we found that [the write guard could block a program from using a test directory](2026-12-24-benchmark-grading.md#follow-up-2026-12-25-which-directory-should-be-writable). Before collecting replacement scores, we selected **all 189 submissions already graded**. We kept both observations, never the better of the two.

We matched the source digest, target, catalog, evaluator, offline package, scoring rules and quality measurements for each pair. We compared each executed test by identity and category, including 288 executions per side omitted from the collection inventory. We narrowed the repair to identified test directories. The grading wrapper, setup checks, transfer mechanism and outer time limits also differed from some original runs. Timing can vary. This comparison measures the difference between grading conditions, not the effect of the guard alone.

| Verified pairs only | Original diagnostic | Revised | Gained | Lost |
| --- | ---: | ---: | ---: | ---: |
| Strict: all tests | 15/182 | 20/182 | 5 | 0 |
| Isolated: excluding regression tests | 26/182 | 36/182 | 10 | 0 |
| Core tests only | 57/182 | 106/182 | 49 | 0 |
| Individual test passes | 13,336/28,751 | 20,692/28,751 | 7,542 | 186 |

Subject to the [benchmark’s definitions](../../software/scb-analysis/README.md), we count a solve only for a nonempty set of tests. Strict gains spanned four problems, isolated gains six and core gains sixteen. Mean erosion (0.7905) and verbosity (0.3310) were unchanged on the matched set.

**The original warning was a poor way to select work.** Outcomes changed in all 61 verified pairs with the original test-directory denial signature, but also in 26 of 121 without it. The latter contributed two strict, three isolated and fifteen core gains. Of 6,672 individual outcomes bearing that signature, 5,539 became passes. Another 2,003 gains lacked the signature. Simply turning every flagged failure into a pass would have predicted 27 strict, 43 isolated and 93 core solves on these pairs. That arithmetic exercise was neither a forecast nor an alternative score.

**The losses matter.** The 186 lost passes represent 65 distinct problem-and-test identities across four problems. A test can recur at later checkpoints. One cluster involved assertions about error handling. A program that failed for an unrelated reason could have satisfied an earlier assertion, but the observations do not tell us which earlier passes, if any, were incidental. We retained all losses. Separately, 16 test errors became ordinary failures, not passes.

## Which measurements can we use?

- **Seven withheld pairs.** One checkpoint still showed denied writes to sibling paths. A separate problem showed denied access to a fixed temporary path on five checkpoints. We withheld that whole six-checkpoint problem, including one without that signal. We did not widen permissions to get a score. Including all seven for diagnosis only gives **15 → 20 strict, 30 → 40 isolated and 62 → 111 core out of 189**. The solve changes are the same; the denominators are not.
- **Six later implementations.** These were first graded under the revised guard. They added one solve by each definition and have no original grade to compare. With them, we have **188 usable measurements**: 21 strict, 37 isolated, 107 core, mean erosion 0.7856 and verbosity 0.3334. These are checkpoint averages and counts, not averages of problem scores.
- **One unavailable implementation.** A provider policy rejection left no submission. We did not replay the request or score it as a failure. This accounts for 188 measured, seven withheld and one unavailable out of 196 planned checkpoints.

The calibration brief, *How does one plain doer compare with Codex on SCB?*, recorded the [GPT-6 Sol Medium reference](https://www.scbench.ai/leaderboard) in Codex 0.155.1 at 15.31% strict and 25.51% isolated. We predicted a larger strict than isolated shortfall, requiring at least 21 more isolated than strict solves over 196 checkpoints. **Leave that prediction unresolved.** We cannot match the denominator. We also lack independent confirmation of effective reasoning effort and identical harness settings. Subscription access does not establish comparable API spend.

## What to check next

Before another full calibration, use synthetic programs to distinguish a required sibling output from an unrelated protected sibling, and a required fixed temporary file from access to someone else’s file. Establish which writes the benchmark requires first. If a required operation cannot be supported without compromising isolation, report the limitation. A successful write somewhere else is not evidence that the required write succeeded.

**Retracing the result.** Use the private December 23–26 calibration record: the frozen roster and package plan, paired verification logs, withheld cases, recovery records and final census. Join on problem and checkpoint, verify the seals and compare both directions of the native outcomes. Five interrupted transfers and one lost command session had no collected result. We graded those same sealed submissions separately after checking disposal and worker health. A different worker had a complete archived result but two release events after a stop timeout. We verified removal separately and recovered the authenticated result without regrading. Its time to removal remains unknown. None of those interruptions counts as a test failure. Keep [measurement integrity separate from the benchmark’s verdict](../../decisions/0011-benchmark-grading-and-measurement-integrity.md).
