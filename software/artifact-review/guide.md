# Artifact review in Pi

## Contract format

Each governing specification for decision records, stories, the glossary, references, notebook entries and experiment briefs contains exactly one standalone `review-contract` block. The reviewer reads the contract from the specification, not from the artifact under review. The artifact itself needs no such block. Copy the fences exactly. Start fences and declarations in column one. Blank lines are allowed. Everything outside, including nested examples in other fences, is context only.

````markdown
```review-contract
input: domain/glossary.md
question: Does the glossary define each factory-specific term?
```
````

Use zero or more inputs and at least one other declaration. All require nonempty values.

| Declaration | Meaning |
| --- | --- |
| `input: domain/name.md` | Required Markdown companion directly under `domain/`; basename uses letters, digits, `_` or `-`. |
| `rule: direction` | One actionable pass condition. On failure, cite the mismatch in the artifact and return the rule itself as the correction. |
| `question: text` | Ask Jev to assess the requirement. |
| `check: key \| text` | Run a deterministic check. `story-uuid-match` compares filename and heading UUIDv4s character for character. |

**Stories:** Change requirements in rules or checks, not in field notes. Keep examples and advice there. Try changes on a draft and a review fixture before extending the convention.

The hook reads every input, even unchanged ones. Malformed contracts, unknown checks and unreadable inputs stop review without failing the artifact. After checks pass, Jev assesses remaining criteria using the spec, artifact and companions. The hook reads the supplied text and skips link targets.

## Running reviews

The settled-turn hook summarizes changed artifacts in one persistent message with verdicts, findings and blockers. After a spec edit, request reassessment explicitly. Use `/review-decisions`, `/review-stories`, `/review-glossary`, `/review-references`, `/review-charter` or the notebook commands below for read-only verdicts from the same reviewer. Both modes record the assessment against the submitted artifact and spec revisions. Use [DR-0002](../../decisions/0002-validate-artifacts-at-handoff.md) for independent handoff review.

| Command | Direct Markdown children of | Shared contract |
| --- | --- | --- |
| `/review-notebook` | `notebook/entries/` | [Entry spec](../../notebook/entries/entry_spec.md) |
| `/review-experiments` | `notebook/experiments/` | [Experiment spec](../../notebook/experiments/experiment_spec.md) |

Both commands and the hook skip `README.md`, `*_spec.md`, subdirectories and everything else in `notebook/`, including raw runs and evidence. Put shareable documents directly in the two review directories. The reviewer reads each document. Check linked attachments and disclosure separately.

After approval of any contract change, explicitly reassess affected artifacts, including unchanged ones. For significant changes, also test a missed case and a nearby acceptable case before adoption.

A story review sees the submitted story, not its history. At [handoff](../../stories/story_spec.md#identity-and-handoff), check that each criterion has its explicit anchor. For work already started, compare the promises and IDs with the revision at implementation start. If that revision is unavailable, report the comparison as incomplete.

The human-owned charter spec uses prose review. The root `spec_spec.md` and the software review baseline have no artifact commands.

## Software review on request

Use [`/review-software <directory>`](../../.pi/prompts/review-software.md) for a directory or [`/review-open-changes`](../../.pi/prompts/review-open-changes.md) for staged, unstaged and untracked changes. Settling a turn runs artifact review only. Follow the [implementation spec](../implementation_spec.md#hand-off) for independent review at handoff.

## Reviewing spec changes

When human feedback challenges a pass, follow [DR-0002](../../decisions/0002-validate-artifacts-at-handoff.md#when-human-feedback-challenges-a-pass). Check both a missed case and a nearby acceptable one. Verify the reason for each verdict: rejecting a formatting mistake does not establish that the reviewer noticed missing behavior.

Prefer Mermaid for diagrams embedded in Markdown. Compare changed `*_spec.md` files with [references](../../domain/references.md). Credit new sources that shaped a factory practice and explain what the factory borrowed. Flag missing credit or explanation by naming the source and practice. Skip illustrative links and existing adequate credits. This is a handoff check, not a prerequisite for assessing the root spec.
