# Two zeroes, two different actions

31 December 2026 · Orchestration handoff from the December 29 design exercise. We wanted a domain team to be able to correct a line before an agent ran it. Could we describe the same rules in three notations and tell which action should follow a pair of reviews? We tried a fictional reminder preview, not a production application or a workflow engine.

## The tests got the count right

We deliberately put a misleading message in a three-row table and left the wording out of the count checks. A confirmed choice produced one preview. A refusal and an unavailable consent service each produced zero. The display called **both** zeroes a refusal.

All three counts passed. The agent reviewing maintainability passed the table. A separate agent trying the user's steps selected refusal and then service offline. It rejected the identical messages: a coordinator could skip the check that was still owed. A fresh doer changed the offline case to say that consent was unknown and to check again. The counts stayed the same and both fresh reviews passed. As a control, showing one preview for a refusal failed a count check and the reviewers were not called.

These were tool-free reviews of a fixture, not people using an application. We sent no reminders. The planted fault tells us what these assertions missed, not how often either reviewer catches mistakes. Keep a regression that checks **zero previews, unknown status and a next action** together. It should reject the original message and accept the correction.

## What does “wait for both” mean?

The [earlier counter](2026-12-27-composing-a-handoff.md) recorded a passing result without enforcing a gate. Here the proposed rule was to wait for a conclusive report from each role on the **same candidate**. Keep a report that arrived early. A missing report calls for reconciliation, not an automatic repair. Combine supported defects into one repair request and give the revision a new identity. A late pass for the old revision must not advance it. Two passes allow team review, not deployment.

The December 29 comparison used these representations:

- [AWML 0.11.2](https://github.com/chrismdp/awml/blob/v0.11.2/SPEC.md#L43-L61) showed the parallel paths. Our drawing used a label to say when to continue.
- [Warp Open Factory Spec 0.2.0](https://github.com/warpdotdev/open-factory-spec/blob/131a6e04ef01c287967a0470a55a9cf48b05b907/SPEC.md#L208-L225) described the workers. Our draft assumed a separate service to collect both reviews rather than treating two prose conditions as parallel dispatch.
- [Open Workflow 1.1.0](https://github.com/open-workflow-specification/specification/blob/v1.1.0/dsl-reference.md#fork) let us write the parallel steps and the decision that followed. We used the [schema's branch list](https://github.com/open-workflow-specification/specification/blob/v1.1.0/schema/workflow.yaml#L621-L644) where the reference table and example differed.

All three YAML drafts parsed and their route targets existed. Review caught a route that sent a bare failure back without a reason. After revision, the Open Workflow conditions gave the expected next action on 17 synthetic inputs in jq, including stale and duplicate reports. Nonblank findings still need a reviewer to establish that they are supported. No official validator or runtime ran. An array containing both answers cannot show what happens if a reviewer never returns.

## When to reopen

Keep a shared [run identity](2026-12-29-software-factory-runs.md) for people and agents. Show the operator what decision is blocked and why, separately from engine progress. Test whether that saves a manual status inquiry before assuming a dashboard is needed.

Revisit orchestration when a real handoff requires a reliable wait for multiple reviews. Compare a simple checklist with one isolated implementation using harmless substitute reviewers. Delay one answer, reverse their order, drop one and replay an old pass. Count actual calls: no premature advance, no duplicate repair, no stale approval. A nested line should make the same decision as the direct one. Open Workflow is a candidate to test, not a decision to replace Fabro.

For authorized follow-up, the private December 29 record **One factory loop, three notations**, revision 3, contains the two previews, review outcomes, conditions and case groups. The accompanying **Assembly lines that domain teams can use**, version 5, separates the proposed runtime trial from the desk exercise. No team comprehension or customer outcome was measured.
