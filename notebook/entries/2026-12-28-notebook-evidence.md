# Can the fifth excerpt change who said the first?

2026-12-28 · Follow-up to [notebook search](2026-12-28-notebook-search.md). Which distinctions are worth discovering before writing code? This is a repair and a comparison of two ways to implement it, not a test of a discovery method.

## Start with what the reader can conclude

An agent wants to cite “Orchard ticket reservations open.” Which revisions support that sentence? In our synthetic notebook the trial has it on line 2 under “Orchard ticket reservations”. Local main has it on line 3 under “Plan”, at the same path. Both passages match the question.

At `93c79ad` ([PR #7](https://github.com/RubberSideDownTech/mission-driven-software-factory/pull/7)), **adding one more notice changed the attribution of a sentence we didn't edit**. With three other trial notices the result cited both commits. With four it still showed the sentence, but cited only the trial. Both source reports said “matches” in both cases. The five-section limit took effect before combining citations.

[AC-9](../../stories/consult-notebook-first-0460366d-c506-4398-a3e3-bf8313f918d1.md#ac-9) already asks for both citations. The missing distinction was between **choosing what to quote** and **establishing who said it**. Our earlier check for an [omitted match](../../software/roam-notebook-search/test/search.feature) protected the source report, not the quote.

## Work backwards to discovery

These are questions we could have asked. The answers come from the contract and examples, not a new interview.

| Change one fact | What should the reader see? | What does that tell the builder? |
|---|---|---|
| Another notice pushes the weaker copy below the limit. The sentence is still shown. | Both matching revisions, each with its own location. | The display limit can remove a quote, not one of its supporting revisions. |
| The same words now occur on a different page. | No citation from that page attached to the first one. | Wording alone does not identify a quote. |
| Only the trial's heading makes the words match the question. | Only the trial cited for that answer. | Judge each occurrence in its own context before combining evidence. |
| Main cannot be read instead of returning no match. | Partial evidence and an unavailable source, not a completed miss. | A list of excerpts cannot tell us which searches finished. |

A check independent of the ranking formula: for **each displayed path and excerpt**, the cited revisions should be exactly those with a matching occurrence there. Check the lines as well as the commit names. Equal text is not proof of agreement about what it means.

## Two repairs, the same checks

We took two ideas from John De Goes’s [type safety](https://degoes.net/foundations-of-quality-software-2026/00-type-safety/) and [mutation testing](https://degoes.net/foundations-of-quality-software-2026/04-mutation-testing/) lessons: try to assemble invalid combinations, then deliberately introduce plausible mistakes to see what the checks notice. The cases and conclusions here are ours.

1. `2696cbb` adds a [native example](../../software/roam-notebook-search/test/search.feature) and a [bounded check](../../software/roam-notebook-search/test/search.test.ts) varying the number of other notices, which side is busy and whether the path changes. Both failed on the missing main citation before changing the software.
2. `86697a5` adds seven lines. For every displayed quote, recover missing commits from the full set of matching sections. All stages still exchange the same kind of hit.
3. `9f6be2e` adds eight more lines net, with a larger diff. In [search.ts](../../software/roam-notebook-search/plugin/search.ts), one occurrence has one citation. A section match groups locations for selection. A displayed hit has at least one citation at construction. The operation that cites a quote needs **both** the selected sections and the matching occurrences. The test files did not change.

Both repairs passed strict Bun checking, 17 Node tests and 16 acceptance scenarios (119 steps) under the [isolated setup](../../software/roam-notebook-search/guide.md#try-it-in-isolation). The separate plugin packaging check still lacks the human-owned README. No live installation was changed.

### Which mistakes still fit?

Before checking faulty copies we expected the different shapes to reject the selected sample in place of evidence, but not a wrong line number. We tried each edit separately in disposable copies. These were targeted checks after seeing the defect, not a blind comparison.

| Deliberate mistake | Seven-line repair | Typed repair |
|---|---|---|
| Select occurrences before grouping them by section. | Compiled. Tests failed. | Compiler rejected `select(matches)`. |
| Look only in the selected sample for missing support. | Compiled. Both new examples failed. | Compiler rejected `cite(selected, selected)`. |
| Give a newly added citation the first citation's starting line. | Compiled. Both new examples failed. | Compiled. Both new examples failed. |

The local verification record for these revisions retains the edits, diagnostics and test output privately. To repeat the last check, change only the citation being appended for the missing revision: copy its other fields but give it the first citation's `start`. The expected main location is line 3, not 2.

**The types moved two failures earlier. They didn't detect a mistake that escaped these tests.** We also tried passing only the first five matching occurrences to `cite`. That still compiled: a shorter list has the same type. The bounded check caught the missing citation. A nonempty list does not prove completeness.

The seven-line repair is enough to correct the observed behavior. The case for the extra change is narrower: the caller can see which evidence it must provide, and the identity of a quote is defined once. The cost is more code to read and another pass over matching occurrences. We dropped another design that reserved citations on shared quote objects before selection. It could change which location came first and made the same objects serve two purposes.

## What would make this a useful discovery technique?

Try the [counterexample approach](2026-12-14-properties-and-counterexamples.md) before giving a new builder the solution. Start with the reader's question and the two notebook pages. Ask what changes when a notice is added. Withhold the implementation, this explanation and at least one contrasting case. Can the builder predict the citations when the roles reverse, and reject a citation that depends on someone else's heading? Judge the observable answer, not whether the builder invents our type names. We have not run that test.

A further question for a reader: if two months have an identically named subsection and the same short answer, is the nearest heading enough to identify the month? Current citations give that heading and a line range, not the whole outline. Before expanding the tool, look for a decision the reader gets wrong even with those locations.
