# Can one shared requirement guide a real decision-record repair?

Proposed follow-up to the [unified spec pilot](../entries/2026-12-21-unified-spec.md). Only the numbered decision example gave a clean sequence. Before changing the live reviewer, try one existing record, [DR-0003](../../decisions/0003-try-the-simplest-thing-that-could-work.md). No format contest, new adapter or other artifact families.

**Prediction:** A fresh reviewer will detect a missing cost under the changed requirement, a doer will restore the trade-off using that feedback, and a fresh reviewer will accept the repair. A wrong reason, invented cost, changed policy or rejected repair counts against using this handoff as it stands.

## One difference

Use private copies of DR-0003 and its domain companions at b6a66d7. The intact record says we can learn early but may discard the first implementation. Remove only “, but may discard the first implementation rather than extend it” for the deficient copy. Give both roles the same underlying fact that the first implementation may be discarded, not the intact text as an answer key.

Use the isolated numbered decision contract from the pilot. Change only R5 from explaining the gain to explaining the gain **and cost or risk**. No second statement in the prompts. Freeze the records, evidence, role instructions and both contract hashes before running. Keep the current repository contract and DR-0003 untouched.

1. **Calibrate first.** In independent contexts, check the deficient copy against the earlier contract and the intact copy against the later one. Both must pass. If either fails, stop: the contrast is not isolated. Don't count setup failure as a failed repair.
2. **Review.** Give a fresh reviewer the deficient copy and later contract. Require rejection citing R5, the missing downside and an actionable correction. A pass or unrelated diagnosis stops the trial.
3. **Repair once.** Give a fresh doer that copy, the actual finding and the same later contract and evidence. Have a fresh reviewer assess the result without the prior verdict. Check that the repair preserves the decision and expresses the actual downside, not just the word “cost”.

## Stop and decide

Before running, secure human approval and separate run authorization. Confirm the fixed-price model, coverage, isolation and evidence location. At most five tool-free role calls, same model and settings, no automatic retries or overages. Stop on leaked answers, changed inputs or unavailable service. Record missing observations as incomplete.

Retain exact packets, hashes, timings, usage, verdicts and the repair diff privately. Report the observed sequence and safe evidence identifier in a dated notebook entry. If successful, use this handoff for the next decision draft under human supervision. Otherwise investigate the first divergence. One case cannot establish superiority, reliability or compatibility with the production classifier.
