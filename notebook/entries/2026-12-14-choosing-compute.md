# When does cheaper compute make the whole task cheaper?

2026-12-14 · While discussing [how to evaluate domain properties](2026-12-14-properties-and-counterexamples.md), we asked whether a less expensive model could do the same review without losing quality.

Consider a machine on the assembly line that checks whether a story names a benefit beyond restating the capability. A model might return a quick verdict but send good stories back for needless revisions. It might also pass weak stories that cost a builder hours later. A low price per verdict tells us neither how often those errors occur nor what they cost.

## Two questions for a comparison

1. **Which alternatives qualify?** Agree on the required quality and other constraints for this task first. For story review, compare verdicts on the same expert-labelled cases, counting missed problems and unnecessary rejections separately. If a deadline or privacy boundary is mandatory, a cheaper option that misses it does not qualify.
2. **What should we optimise among those that qualify?** A team waiting for feedback may value elapsed time most. A team short of reviewers may value minutes of human attention. Compare the whole task, including retries, escalations, corrections and downstream rework. For a frequently repeated check, include the cost of building and maintaining it over the expected workload.

One [division of work](../../domain/glossary.md#regulated-execution--control) to test: code checks story format, a model judges the stated benefit and a person resolves disputes. Does that save time at acceptable quality? [Limit the conclusion](../../decisions/0008-match-evidence-to-the-decision-and-the-claim.md) to the task we test.

**Next comparison · 2026-12-18.** Start with one missed problem and one needless rejection that the expert can explain. If we can’t agree on their expected verdicts, clarify the property before pricing alternatives. The private SCB review observations illustrate how to trace the cost of a correction past the initial verdict.

**2026-12-19 · Recovery note.** See [how to follow a correction](2026-12-19-reconstructing-agent-work.md).
