# What does it mean to preserve mission work?

26 December 2026 · Domain refinement · **Open for the factory operator**

We want to track one discovery from a story to a decision about shared meaning. This is the first case for the [proposed refinement workflow](../../.pi/skills/grill-with-docs/SKILL.md#refine-domain-knowledge). It does not establish a definition or change any acceptance criterion.

## What prompted the question

Three Proposed stories refer to work that survives an operation. The story texts at the original revision `9636915` are identical at the rebased revision `2653437`:

| Source | What the story says |
|---|---|
| [Deploy AC-8](../../stories/deploy-private-factory-fd425312-a8f9-4600-8fe8-dd4175eb0272.md#ac-8) | Repeating deployment leaves missions and their work intact. |
| [Add AC-7](../../stories/add-mission-workspace-3f864865-2ba0-4f94-9a0f-42670ec7fc56.md#ac-7) | Repeating a matching enrollment reopens the same work. |
| [Update AC-4](../../stories/update-factory-75d274f6-9076-46d5-a895-831e6772bcbe.md#ac-4) | After an update the operator can inspect unchanged staged and unstaged work. |

These proposals could repeat a single assumption. The [offline recovery rehearsal](2026-12-24-roam-offline-rehearsal.md) supplies a concrete distinction: restoring a combined patch preserved file contents but lost which changes were staged. That was a local Git exercise, not a deployment or enrollment test.

## Next decision

A developer selected one of two edits to a file for the next commit. After reopening the workspace both edits remain, but neither is selected. Update explicitly protects that selection. **Should losing it also count as losing work when repeating deployment or enrollment?**

If it matters across operations, propose the shared meaning with this example and check the affected promises. If the answer depends on the operation, name the difference and keep those obligations local. If the operator needs another case, record which one. No decision about recovery after data loss follows from this example.

## Follow up

Add a dated note or link here when the operator answers. Keep the reason, scope and affected criteria. Record whether we reused an existing meaning, kept it local, proposed a shared refinement or left it open. For a [shared refinement](../../decisions/0015-refine-domain-knowledge-from-stories.md), link the proposal and, separately, any approved revision. Use the [notebook index](../index.md#follow-an-investigation) to return to this case rather than keeping a separate list of stories.
