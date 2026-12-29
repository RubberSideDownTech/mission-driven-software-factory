# Did the right work happen next?

29 December 2026 · Three questions came up while looking for a first workflow to automate, sketching a view of running work and finding out which research was ready for review. Each question has a plausible but misleading shortcut.

## Did the candidate pass?

A review can run successfully and tell the builder to stop. In a December 28 review of earlier workflow records, the team found a blocked stage whose execution succeeded. This is a secondhand observation from the private workflow mapping summary, not an independent recount. The records included overlapping histories and many requests from other agents. Counting conversations would not tell us how often a person needed help.

The [word-count exercise](2026-12-27-composing-a-handoff.md) showed the converse problem: the candidate met the limit even though the check didn't control what happened next. Before automating repairs, replay one passing handoff, one rejection and one missing review. Inspect which work would run, including after a duplicate notification. A missing verdict calls for [recovering the review](../../decisions/0002-validate-artifacts-at-handoff.md), not changing the candidate. No automatic repair policy was tested or adopted.

## Did the caller receive the work?

In the [plain-doer launcher at 5f14cd8](https://github.com/RubberSideDownTech/mission-driven-software-factory/blob/5f14cd8673f447000b7f3549bcf77f68d0bfead8/software/available-assembly-lines/plain-doer/launcher.ts#L471-L502), a successful Fabro run with a confirmed seal still has to deliver its source. Copying the artifact can fail. That's a code path, not a failure we observed in a live run.

For a first run view, show what the engine reported separately from what reached the caller. Try displaying a synthetic successful run with a missing delivery. Can the operator tell which action still needs attention without starting another run? A diagram of the workflow alone would not answer this. We haven't chosen a new workflow format or engine.

## Did we ask anyone to review it?

On December 29 we compared the factory's public branch heads with the open PR list. The [deployment reply study](https://github.com/RubberSideDownTech/mission-driven-software-factory/compare/b5e2464...0e39478) was already public, but [PR #8](https://github.com/RubberSideDownTech/mission-driven-software-factory/pull/8) stopped at the client. At the time of the check there was no separate PR for the study. Looking only at open PRs missed the finding; looking only at branch names could count the same client twice.

Check which exact commit a PR proposes and what it builds on. Then ask whether the decision in the description still matches the change. For example, [the last revision of #5](https://github.com/RubberSideDownTech/mission-driven-software-factory/commit/9f5f0dda2151c0d94eb31069430a7d83c3f16c56) narrowed the change to least privilege per agent. Its earlier description still discussed verifying human approval after a handoff. The [merge message](https://github.com/RubberSideDownTech/mission-driven-software-factory/commit/08f5f2465ab3416ac568b9ce08d3efdabe0336bb) records the narrower scope.

A small handoff worth trying is **finding, exact revision, pending decision, responsible workstream**. Can a fresh reader find the current decision without reviving a superseded proposal? We have not measured whether that handoff saves time. Keep private evidence separate from the [public proposal](../../decisions/0007-review-public-changes-before-integration.md).
