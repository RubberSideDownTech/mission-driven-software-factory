# Write and review a living decision

A decision tells readers what to do now and why. Use this same document and evidence revision for drafting and review. The numbered requirements govern the record. Advice, examples and supporting facts are not additional obligations.

## Before assigning a number

Separate the commitments from the proposed implementation. Compare each with the closest approved choice. What could someone do differently if this choice took effect? Would that still matter if the implementation were replaced?

- If nothing changes, cite the existing record. Amend it in place for a revised understanding of the same choice. Reconcile references if the choice no longer applies.
- Put procedures with the implementation, intended outcomes in stories, hypotheses in experiment briefs, observations in the lab notebook and supported conclusions in compiled truth.
- For example, organizing evidence into folders need not change what readers can conclude. Requiring another laboratory to reproduce a result before release could block an otherwise acceptable release.

At handoff, report the nearest rule, distinguishing action and destination separately from writing quality. Compare the agreed intent with the approved baseline. A peer draft signals possible overlap, not approval. If its status changes the answer and isn't known, the comparison is incomplete. A document pass alone cannot establish fit.

## Writing and handoff

Use `decisions/NNNN-short-title.md`. Aim for one page. A table can help readers compare cases. Revisit when is optional. Keep the reasoning about where to file the choice out of the record.

Decisions are [Tier 2](../domain/charter.md#4-artifact-authority-tiers). Preserve numbers on amendment. For an independent choice, check Git history including removed records and use the next unused four-digit number. Never recycle identifiers. In the commit explain what prompted the change and why the previous choice no longer fits. Link available evidence. Preserve historical evidence as recorded.

Check history, commit rationale, approval, references and diagram rendering separately at handoff. The reviewer of submitted text alone cannot establish those facts. Identify checks not performed. Existing proposals require human disposition; Git authorship and passing review are not approval. Only a human can approve the exact revision for integration.

## Review

Use the [shared format](../software/artifact-review/guide.md#contract-format). Review the submitted text as it would read on main, not the drafting process. Peers are comparison material, not evidence of approval unless explicitly verified. Do not infer approval from filenames, links or presence. Missing required inputs or two plausible readings that change the verdict block assessment. Identify the missing input or question instead of inventing a correction. An omitted obligation in the record is a defect, not an unavailable input.

## Requirements

- input: domain/glossary.md
- input: domain/references.md
- input: peers
- check: nonempty R2

- [R1] State exactly one current choice. Separate independent choices. Move unanswered research questions or trial plans without a choice to an experiment brief. This rule concerns the number of choices, not their durability.
- [R2] Use the filename's four-digit number in the heading `# DR-NNNN: <choice>`. Correct a mismatch in the heading. Include Context, Decision and Consequences.
- [R3] Omit metadata fields Status, Date and Decider and supersession chains. Explain the current choice without making readers reconstruct earlier decisions.
- [R4] Explain the problem, response and rationale, including why a serious alternative was rejected if one is presented.
- [R5] Explain the gain and material cost or risk of each trade-off of the decision itself in plain language. Use the supplied facts about the choice; a limitation of an illustrative example is not a trade-off of the decision.
- [R6] Keep temporary arrangements out of standing decisions. Move pilot-only steps and rollout checklists to implementation documentation and run observations to the lab notebook. A permanent prerequisite is not a pilot instruction. Brief illustrations and links to evidence are fine.
- [R7] Move replaceable layout, tool or wiring details to implementation documentation. A lasting constraint on what people may do belongs in a decision even if the implementation changes. Assess any separate policy alongside a layout on its own merits.
- [R8] Distinguish evidence from assumptions and expected outcomes. Explain why cited research applies without presenting external findings as local validation.
- [R9] Preserve permissions and outcomes across diagrams, tables and prose. Correct forbidden paths, not harmless omissions.
- [R10] Check each shared term separately. For existing glossary terms, use the defined meaning and link the first use. For new shared meanings, request a glossary definition before requesting a link. Ordinary words do not require entries.
- [R11] Credit models and vocabulary borrowed from external sources in the references file and identify what the factory borrows or adapts. A supporting citation alone needs no entry.
- [R12] Only an overlapping peer triggers a comparison. No overlapping peer means no violation. If its approval is unknown and matters, assessment is incomplete. For an approved peer, cite it instead of duplicating its obligation, or amend it if the same choice changes. Compare permitted actions, not shared words.
