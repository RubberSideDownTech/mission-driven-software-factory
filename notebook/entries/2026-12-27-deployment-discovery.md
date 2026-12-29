# What did the operator want from the first deployment request?

27 December 2026 · Human discovery follow-up to the [synthetic rehearsal](2026-12-26-synthetic-discovery.md). This is a change to the proposed outcome, not a deployment result.

**29 December follow-up:** Read the December 27 account below as history. The outcome survived; the interface changed twice. [PR #8](https://github.com/RubberSideDownTech/mission-driven-software-factory/pull/8) proposed direct commands that submit to a service, without requiring Pi. The December 29 sandbox story (local draft, 34b1479c) then proposed provisioning directly from the invoking computer, without requiring a pipeline. Neither Pi nor the mandatory pipeline described below is the current starting point for that trial. Its first question is narrower: can a separate status check identify the intended infrastructure? That would not establish a working factory. Check private entry and persistence separately. This note grants no deployment authority.

## What changed

At `9e9a9ca`, Deploy AC-1 ended with a plan. The [pricing example](2026-12-26-evaluating-factory-promises.md) could expose a misleading estimate, but we had not established that reviewing an estimate was the operator’s task. The operator challenged that starting point and confirmed the revised outcome in a separate discovery conversation: from a fresh devcontainer, ask Pi to deploy and return to a working, private, persistent, empty factory.

Provider research comes first. GCP is the current choice for RubberSideDown, not a rule for every client. The pipeline handles planning and verification. The request itself should authorize standard deployment. It grants no authority to enroll missions or deploy client applications.

The operator distinguished two cases when the usual machine is unavailable: take a suitable same-price replacement without asking again, but ask before spending twice as much. The discussion did not establish a universal spending threshold. Pressing for one obscured the useful distinction between routine choices and exceptions. [DR-0009](../../decisions/0009-optimize-for-validated-learning.md) supports deferring unnecessary detail, not guessing at spending authority.

## What to check next

The proposed revision to the [plan-first story](../../stories/deploy-private-factory-fd425312-a8f9-4600-8fe8-dd4175eb0272.md#ac-1) called for one protected operator request instead. The revision was drafted separately; the linked story still describes the earlier plan. Confirm that boundary before coding. The [handoff](../../software/factory-deployment/capabilities_spec.md#handoff-across-the-authority-boundary) must distinguish that request from an agent reproducing the same text. For the substitution cases, observe both what the executor would change and whether it interrupts the operator. A system that asks on every choice can avoid excess spending and still miss the point.

The [plan-only exercise](../experiments/roam-deployment-plan.md) and its reconstruction comparison are deferred, not failed. Revisit them if the operator identifies a separate need to inspect a plan. The question of how much information a fresh builder needs remains open. Keep the earlier reading notes and synthetic examples as research, not evidence of operator agreement.

## Possible later improvement: a Foreman session

The operator suggested creating a Foreman agent session during installation, then deferred it. Revisit this after the first working deployment, when we can observe which routine tasks still require a return to the checkout. For example, could the operator request [mission enrollment](../../stories/add-mission-workspace-3f864865-2ba0-4f94-9a0f-42670ec7fc56.md#ac-1) from inside Roam? Neither that responsibility nor any permissions have been agreed. Initial deployment does not depend on a Foreman.
