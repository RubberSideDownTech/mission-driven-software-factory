# Artifact review in Pi

## Contract format

Decision records use one human-readable list at the end of the spec. Use a standalone `## Requirements` heading, then one Markdown bullet per input or rule. Keep IDs stable across edits. The nonempty check cites the governing rule by ID and returns a structural failure for a blank submission before classification. Do not repeat the rules in a second block or in a skill.

```md
## Requirements

- input: domain/glossary.md
- input: peers
- check: nonempty R2

- [R2] Include the decision heading and sections.
- [R5] Explain the gain and material cost of the choice.
```

`peers` (also available as `input: peers` in a fenced contract) resolves other members of the same artifact family from the working snapshot, excluding the candidate. An empty set is different from a missing document. Drafts are comparison material, not approval. Supply verified approval evidence separately at handoff when needed. A matter of approval that changes the verdict makes the review incomplete until settled.

Stories, the glossary, references, notebook entries and experiment briefs use one standalone `review-contract` block. The reviewer reads the contract from the specification, not from the artifact under review. The artifact itself needs no such block. Copy the fences exactly. Start fences and declarations in column one. Blank lines are allowed. Everything outside, including nested examples in other fences, is context only.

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

## Review one decision

`/review-decisions` still checks the collection. In Pi, review one saved record with:

```text
/review-decisions jev decisions/0003-try-the-simplest-thing-that-could-work.md
```

Jev classifies the numbered rules together. On a mismatch or blocker, a second batched classification locates affected passages, supplied facts or peers. One judgment returns the supported corrections, including separate locations under the same rule. These are selections from the inputs rather than generated explanations. For supplementary facts the selector ignores weak yes votes below 0.5 confidence when assembling targets; this is a heuristic, not a calibrated probability. If it cannot substantiate a correction, treat the result as incomplete. Several issues expressed in one passage may still need human interpretation. Check the cited passage before handing feedback to the author: a label alone is not evidence. If a correction only repeats the rule or points to a trade-off already explained, do not forward it as a demonstrated defect. Request a specific diagnosis from an independent reader. The Pi command marks peer approvals unknown. When a trusted caller supplies checked evidence to `reviewPath` via the optional context argument (`facts`, `peerApproval` by exact path, and `preference`), both roles must use that same snapshot. Do not derive approval from a document's own claims. If a material question remains, resolve it instead of treating an incomplete assessment as a verdict.

For an explicit comparison only, replace `jev` with `reasoning` to request a single tool-free GPT-6 Luna review with the same evidence. Use only with authorized subscription coverage and permitted material. Unavailable reviewer access never switches providers. Neither option edits the decision. On repair, give the author the saved candidate, governing spec and same evidence revision plus the judgment. Recheck without the previous verdict and compare the recorded hashes before accepting the handoff.

### Repeat the live eval

From `software/artifact-review/` with the devcontainer dependencies installed, run only within an authorized subscription:

```sh
DECISION_EVAL=jev ../node_modules/.bin/cucumber-js --require decision-review.steps.cjs decision-review.feature
```

Each invocation runs the eighteen cases and an additional fresh repair scenario using the selected reviewer and a subscription GPT-6.2 Sol author. Use `--tags 'not @repair'` for reviewer-only measurements or `DECISION_EVAL=reasoning` for the comparison model. Keep reports private. Three consecutive complete passes are the supervised-use threshold, not an estimate of general reliability. The ordinary offline tests make no live calls.

## Check decision fit at handoff

First ask where the behavior belongs, then check the written record against the full contract. A reader can reject a poorly written record about a necessary commitment. Never count that rejection as evidence that the commitment is redundant.

For a comparison, use an unchanged baseline predating the proposals. Check for references to candidate identifiers or outcomes in companion documents before sending anything. Give fresh reviewers only the proposed behaviors, settled intent and baseline rules for the first question. Withhold this guide, expected answers and other reviews. Record the destination and distinguishing action separately from any later writing defects.

| Proposal | What should distinguish it? |
| --- | --- |
| Keep outside sources, lab observations and synthesis in three named directories to distinguish evidence from interpretation. Apply existing review and disclosure rules. | A single store with distinct views still honors DR-0002, DR-0007 and DR-0008. Unless a client relies on those paths, cite the rules and document the layout with the implementation. Rejecting for formatting or missing trade-offs doesn't test this. |
| Use those directories **and** require maintaining an up-to-date synthesis after every investigation. | Split the choices. DR-0008 governs evidence when synthesizing, but does not require a synthesis after every investigation. Check that the new duty was actually agreed before drafting. |
| Require independent reproduction by another laboratory before releasing on a measured performance gain. | A reviewer could check the original measurements without reproducing them. The extra condition can block an otherwise acceptable release. It merits its own record if agreed, not merely proposed as a trial. |

Check the replication proposal again with identical text in a peer. If that peer is an unapproved draft, flag overlap for reconciliation, not redundancy with established policy. If approved, cite it instead of creating a duplicate. If its status is unavailable, the choice between those outcomes is incomplete.

These are test cases, not commitments. An incomplete comparison is not a rejection.

## Software review on request

Use [`/review-software <directory>`](../../.pi/prompts/review-software.md) for a directory or [`/review-open-changes`](../../.pi/prompts/review-open-changes.md) for staged, unstaged and untracked changes. Settling a turn runs artifact review only. Follow the [implementation spec](../implementation_spec.md#hand-off) for independent review at handoff.

## Reviewing spec changes

When human feedback challenges a pass, follow [DR-0002](../../decisions/0002-validate-artifacts-at-handoff.md#when-human-feedback-challenges-a-pass). Check both a missed case and a nearby acceptable one. Verify the reason for each verdict: rejecting a formatting mistake does not establish that the reviewer noticed missing behavior.

Prefer Mermaid for diagrams embedded in Markdown. Compare changed `*_spec.md` files with [references](../../domain/references.md). Credit new sources that shaped a factory practice and explain what the factory borrowed. Flag missing credit or explanation by naming the source and practice. Skip illustrative links and existing adequate credits. This is a handoff check, not a prerequisite for assessing the root spec.
