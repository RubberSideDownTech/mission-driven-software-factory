# How to write and review a spec

**Tier 1 — Human-only.** Agents may suggest changes elsewhere. Only humans edit or approve this guide.

The charter explains why the factory exists and who has authority. This guide explains how to define good work. Neither depends on approval of the documents it guides.

## One contract for both roles

Give the person or agent doing the work and the independent reviewer the same version of the spec, the same rules and the same required evidence. Keep advice separate from requirements. Don’t hide extra requirements in prompts or skills.

## Writing a spec

When creating or revising a `*_spec.md` file, start with these questions. Use the headings if they help. Their names, order and presence are optional. Keep any format the review tools require.

| Suggested section | Questions to answer |
| --- | --- |
| Purpose | Who will use the work, and for what? |
| Authority | Who may create, change and approve it? |
| Scope | What belongs here? What belongs elsewhere? |
| Structure | What must the work contain? Does its format matter? |
| Review | How will a reviewer tell whether it’s correct? What evidence will they need? |

Describe the result. Prescribe a method only when it matters. Prefer diagrams for flows, tables for comparisons and prose for precise rules. Don’t repeat yourself. Credit sources that shaped a practice and explain what you borrowed. Examples alone need no attribution entry.

## Reviewing a spec

Could someone follow it without guessing? Could a reviewer tell good work from a plausible mistake that matters to the user? Show both cases if the spec doesn’t distinguish them. Check that diagrams render and flag paths that contradict a rule, not harmless omissions.

For each version, list what each review requires first. Only those requirements determine the order. No review may depend on its own result, even indirectly. If A needs B to pass and B needs A to pass, point out the chain. Background links can go both ways, and feedback can shape the next version. If required evidence is unavailable, report **Incomplete**.

## Improving a spec

If a passing artifact misses the user’s need, check the work against the reviewed spec revision and ask what needs to change.

| What did feedback reveal? | What should change? |
| --- | --- |
| Missed rule or missing evidence | Fix the review or inputs and reassess. |
| Lasting expectation missing | Revise the spec with the human. |
| One-time preference | Adjust just that piece of work. |
| Wrong goal | Reconsider the goal first. |

For significant changes, check that the revised spec rejects the missed case for the right reason and accepts a similar valid case. Get an independent review. After approval, reassess all affected work, even if unchanged. Fix failures in a separate task and resubmit. Keep earlier verdicts tied to the versions reviewed.
