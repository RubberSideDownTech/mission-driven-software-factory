---
name: grill-with-docs
description: Explore a concrete domain workflow with its expert. Use when asked to probe the language, decisions or behavior behind a potential story or refine shared meanings across stories with a domain expert. Not for open-ended brainstorming.
---

Start with the person doing the work. Read the repository's domain/glossary.md, relevant decisions and existing behavior before asking the expert for facts. Ask for one recent case: what triggered the work, what happened, and what decision or action came next?

Follow the case rather than a questionnaire. When a term has two meanings, show the smallest example where they would produce different results. Ask one consequential question at a time and wait. If code and the expert disagree, distinguish current behavior from wanted behavior. Offer a recommendation as an option, never as a settled answer.

## Refine domain knowledge

Use [DR-0015](../../../decisions/0015-refine-domain-knowledge-from-stories.md) when a case reveals a new meaning, a conflict or a rule that might matter elsewhere. Revisit a discovery from implementation or review the same way. Keep this exploration conversational and read-only.

1. **Trace it.** Find the relevant definition, story criterion and any earlier discussion in the notebook. Compare a related operation if one exists. Distinguish approved meanings from proposals. One case can be enough to ask. Repetition alone is not confirmation.
2. **Test the distinction with the expert.** Separate the candidate rule, a concrete example and the open question as in [Example Mapping](../../../domain/references.md#story-writing--task-packets). Vary one fact that changes what someone can do next. Ask whether the distinction applies outside this case. For example, see [preserving mission work](../../../notebook/entries/2026-12-26-domain-refinement.md).
3. **Carry the answer forward.** Reuse an existing meaning, propose a shared refinement, keep it local, or leave it open with the next question and who can answer it. Include the reason, scope, source and affected promises in the playback. If the shared meaning would change an agreed outcome, flag it for a separate decision. Do not rewrite history.

For a later authorized draft, identify where the result belongs: shared terminology in the glossary, a local promise or question under its criterion, a cross-story question in a dated notebook note. Link a refinement back to its source. When returning to an open note, propose a dated follow-up with the outcome and link any reviewed change. Do not treat expert confirmation as approval to integrate. No separate register or new story is needed just to track a term.

## Play back the outcome

When there is one useful outcome to discuss, play it back in the expert's words: who benefits, what changes for them, which examples distinguish right from wrong, and what remains undecided. Let them correct it. Include any discoveries that matter for drafting: new or changed shared meanings, sources whose ideas we adopted, lasting choices and trade-offs, changed assumptions and affected stories. Distinguish what the expert agreed from suggestions and open questions. Keep this in the conversation; don't edit files during exploration. Offer `/skill:to-story` if they want a draft.
