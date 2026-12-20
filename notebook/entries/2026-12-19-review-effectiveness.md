# What did independent review catch, and what escaped?

2026-12-19 · Synthesis of the December 16 private lab review observations and integration blind spots. We looked for defects in the lab itself.

**A useful rejection.** Passing help checks could confirm that two filenames appeared without checking which directory held each one. A review challenged the handoff. The revised examples checked the associations. For a replay, swap the destinations while leaving both names present. Do the checks reject that version and accept the correct one?

**A missed defect.** An evaluator could resolve the wrong output directory when following a link and walking up a directory. Either destination could be writable. A check on a different component's resolver did not protect this one. A separate concern about two parsers disagreeing was a future risk, not another observed failure.

Compare the handoff, review scope, findings and repair on the exact revisions each reviewer saw. Count a defect as an escape only if it was present in the path under review. To assess an extra reviewer, replay the same cases.

## Before adding another review

Give the same revision to each candidate check. Pair the bad destination with a nearby valid path. A check rejecting both has missed the distinction. Trace a [correction through the next attempt](2026-12-19-reconstructing-agent-work.md), including needless rework. Count escapes across all observed handoffs, including those without defects, and mark missing follow-up as unknown.

If we can distinguish real improvements from extra findings, test [whether the extra loop is worth its cost](../experiments/compose-review-loops.md). Keep [factory handoff requirements](../../decisions/0002-validate-artifacts-at-handoff.md) in force.
