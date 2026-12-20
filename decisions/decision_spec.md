# Writing and reviewing living decision records

A decision record tells a builder, mission contributor or agent what the factory chooses **now**, why, and what trade-offs it accepts. A reader should not need to reconstruct a chain of past decisions to act correctly.

## Choose the right artifact

| What do we need to preserve? | Where it belongs |
| --- | --- |
| A consequential commitment that guides future work | Decision record |
| An outcome to deliver or procedure to follow | Story or implementation documentation |
| A hypothesis and how to test it | Experiment brief |
| What we observed, including surprises | Lab notebook |
| What the accumulated evidence supports | Compiled truth |

A commitment can be made under uncertainty. “Require independent review because a second reader can challenge assumptions” is a choice. “Will adding a second review reduce defects?” is a research question.

## Write the record

Use `decisions/NNNN-short-title.md` and start with `# DR-NNNN: <choice in plain language>`. Aim for about one page. Prefer a diagram when it clarifies relationships or a table when it makes trade-offs easier to compare.

| Section | Reader's question |
| --- | --- |
| Context | What problem or constraint makes this choice matter? What do we know and what are we assuming? |
| Decision | What must future work honor, and why? If a serious alternative was considered, why not choose it? |
| Consequences | What do we gain and what does it cost or put at risk? |
| Revisit when (optional) | What observation or changed condition would make us reconsider? |

## Change the baseline

Decision records are [Tier 2](../domain/charter.md#4-artifact-authority-tiers). Agents can draft changes. Only a human can approve the specific revision for integration into `main`. A passing review is not approval. Existing proposals require human disposition; removing metadata does not approve them.

- **Same choice, revised understanding:** amend the record in place and retain its number.
- **Independent choice:** use the next unused four-digit number. Check Git history, including removed records; never recycle an identifier.
- **Choice no longer applies:** propose removal and reconcile current references. Preserve historical evidence as recorded.

Use Git for authorship, timing and prior versions. In the commit message for a consequential change, explain what prompted it and why the previous understanding changed. Link supporting evidence when available. The record itself must still explain the current rationale.

Check history, approval, commit rationale, references and rendering of diagrams at handoff using the relevant repository state. A reviewer given only a record and its companions cannot establish these facts. Identify any checks not performed; do not infer approval from Git authorship.

## Review contract

Use the [shared review format](../software/artifact-review/guide.md#contract-format). Review the candidate as it would read on `main`, not as a report of the drafting process. An unavailable required input means an incomplete assessment, not a defect in the record.

```review-contract
input: domain/glossary.md
input: domain/references.md

rule: State one current consequential choice. Move an unanswered research question or trial plan without a lasting commitment to an experiment brief.
rule: Match the four-digit decision number in the filename and heading. Include Context, Decision and Consequences. Revisit when is optional.
rule: Omit record metadata fields Status, Date and Decider and supersession chains. Explain the current choice directly, without requiring the reader to follow earlier decisions.
rule: Explain the problem, the chosen response and its rationale, including why a serious alternative was rejected if one is presented.
rule: Explain the gain and the cost or risk of each material trade-off in terms a newcomer can understand.
rule: Keep pilot instructions, temporary exceptions and rollout checks out of the record. Put them in the story or experiment brief, and put run observations in the lab notebook. A brief example, evidence summary or link is fine when it explains the lasting choice without directing a trial.
rule: State what implementations must honor without prescribing replaceable tools, hooks or wiring.
rule: Distinguish evidence from assumptions and expected outcomes. Explain why cited research applies without presenting external findings as local validation.
rule: Preserve the same permissions and outcomes in diagrams, tables and prose. Flag a path that permits a forbidden action, not an omission that leaves the meaning intact.
rule: Use the glossary's meanings and link glossary-defined terms on first use. Identify any new shared meaning missing from the glossary or any missing link.
rule: Credit adopted models and vocabulary in the references file, identifying the source and what the factory borrows or adapts. A supporting citation alone needs no entry.
```
