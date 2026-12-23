# Can we trust a decision reviewer’s pass?

2026-12-22 · Session handoff · [Run guide](../../software/document-trials/guide.md) · [Example plan](../../software/document-trials/example.json)

**A pass tells us what the reviewer accepted. Score the document separately against the agreement.** In one [fixed comparison](2026-12-22-compare-decision-workflows.md#third-commissioning-run-accepted-but-not-correct), a reviewer asked the author to remove two binding recovery conditions. The author did, and the reviewer passed the weaker policy. A separate reader caught the loss. All six workflows in that comparison accepted their documents; only five final outcomes preserved the intended policy.

## What changed our thinking

We wanted to know how little review is needed to produce trustworthy decision records. Three distinctions mattered more than choosing a model.

1. **Does this choice deserve a record?** The [second-brain discussion](2026-12-22-second-brain.md) prompted a proposed record about where to keep knowledge. The [first comparison](2026-12-21-decision-record-fit.md) confused writing quality with whether the choice added an obligation. It also supplied a reference to the draft identifier in unrelated cases. Don't use those verdicts to rank reviewers. Ask instead whether the team must keep a synthesis current or may stop with dated notes. A directory layout cannot answer that question.
2. **What must survive a revision?** The [single-spec pilot](2026-12-21-unified-spec.md) isolated the intended change in only one of nine trials. The [first real-record calibration](2026-12-22-one-decision-handoff.md) stopped before repair. In the [follow-up](2026-12-22-contract-loop.md), a single numbered requirement changed the verdict and guided the repair on two examples. Keep the document rules, the particular decision’s binding intent and the supporting facts fixed for both roles. Changing wording must not quietly change the agreement.
3. **May the author act, and was the requested edit right?** These are different questions. A [structured request](2026-12-22-structured-feedback.md) identifies the requirement, evidence, desired outcome, operation and an exact current line. One invalid edit holds the entire batch. A well-formed but mistaken edit is observable work. The new fixed comparison no longer vetoes heading or implementation-detail findings. [Offline examples](../../software/document-trials/study.feature) show acceptance alongside an incorrect score and preserve the old holds on historical replay. Safety, authority and spending limits still apply.

## What the instrument supports

At d5d666c the decision lab can generate one draft per task and repetition or take a supplied draft. It compares Jev (System 1), a reasoning reviewer (System 2) and a hybrid. The hybrid accepts a Jev pass; otherwise a fresh reasoning judgment **replaces** Jev’s, without seeing it. This is not a test of asking a reasoner to explain Jev’s findings.

In the [generation walkthrough](2026-12-22-commission-decision-lab.md), Jev and hybrid accepted the shared draft directly. The reasoning arm revised it once. A fresh scoring session judged both texts correct. The examples were familiar, the scorer shared the author’s model family, and the protocol changed during commissioning. We did not establish general reliability, a financial winner or a benefit to clients. Model usage is not a subscription bill.

The [advisory reviewer](2026-12-22-decision-evaluator.md#why-this-is-not-ready-for-unattended-use) still needs supervision. Passing a development suite did not resolve missing or conflated diagnoses, the difference between citing and amending a peer, or how to express an ambiguous rule. Keep those limitations separate from the lab’s ability to record them.

## What remains open

The [fixed comparison’s original repair condition](../../stories/compare-document-reviews-d9f74fc9-4da9-4d31-9947-8d03470c6270.md#ac-3) required a demonstrated failure. The steward later chose to let even mistaken structured requests reach the author in isolated trials. We tested the latter behavior, not the earlier restriction. Preserve that distinction when deciding the earlier story’s disposition. The [commissioning criterion](../../stories/commission-decision-lab-4234a209-fec5-4fa2-9884-bee360de1b33.md#ac-3) says which reviewer governs and the [edit contract](../../stories/authorize-document-edits-60acbfaf-d628-4ac3-83f3-c0a1d9ecf871.md#ac-1) defines what the author receives.

## Resume here

From the repository root, inspect the plan without starting a run:

```sh
node software/document-trials/compare.ts plan software/document-trials/example.json
```

With the private evidence available, replay the adverse case with `node software/document-trials/compare.ts report run-i6GjJi`. Find the reasoning-only trial on the defective draft. Explain how it reached both **accepted** and **incorrect** before trusting an aggregate. The [guide](../../software/document-trials/guide.md) covers blind scoring, export and offline verification. Do not distribute raw archives.

**Next research decision:** What is the least expensive reviewer that meets an agreed correctness standard on unseen decisions? Before a larger comparison, agree on the false-acceptance tolerance, independent scoring rubric, and a comparable price or quota measure. Keep the development examples out of the held-out set. If cost evidence is unavailable, report latency, rework and usage separately. Leave software generation, other document families and publication for separate authorization.
