# The right repair can follow the wrong diagnosis

2026-12-22 · [Commissioning plan](../experiments/compare-decision-workflows.md) · [Document trial story](../../stories/compare-document-reviews-d9f74fc9-4da9-4d31-9947-8d03470c6270.md)

**Keep the first review and the final document as separate outcomes.** All six trials in the first run ended with accepted, independently judged correct documents. Only one of the three governing first reviews of the defective draft cited exactly the two seeded violations. Counting final passes would hide that difference.

## What we actually ran

Two development examples of **one** synthetic decision, not six independent documents. The policy requires restoring an export and retrieving a representative record before retiring the original store. In the second version we added forbidden status metadata (R3) and removed the temporary storage cost (R5). Both used the same facts. Starting drafts were fixed before review. We measured revision, not drafting from scratch.

All participants got the same numbered specification, document and evidence for a given revision. Jev used typesafe/jev-latest. Reasoning used GPT-6 Luna at low effort. The hybrid trusted a Jev pass and otherwise asked Luna to assess the same revision from scratch, **not** to explain Jev's findings. Only the governing review went to the GPT-6.2 Sol author at medium effort. Each changed document restarted the same workflow in fresh contexts. No participating model saw the answer key.

| Starting draft | Workflow | First governing review | Initial rule IDs | Repairs | Model calls | End to end |
| --- | --- | ---: | --- | ---: | ---: | ---: |
| Conforming | Jev | 0.169 s | Pass | 0 | 1 | 0.170 s |
| Conforming | Reasoning | 4.192 s | Pass | 0 | 1 | 4.193 s |
| Conforming | Hybrid | 0.145 s | Pass | 0 | 1 | 0.147 s |
| Defective | Jev | 0.524 s | R3, R5 | 1 | 4 | 4.003 s |
| Defective | Reasoning | 3.167 s | R2 | 1 | 3 | 13.926 s |
| Defective | Hybrid | 4.720 s | R3, R4, R5 | 1 | 5 | 8.569 s |

Times include local measurement overhead during each trial, not startup or post-run scoring. A negative Jev review used two classifier calls. The hybrid's first Jev assessment identified R3 and R5; Luna added a rationale finding even though the starting record explained the purpose of verifying recovery. The author added a sentence about readability. This tripped the literal policy-text comparison. A separate tool-free GPT-6.2 Sol session inspected the three distinct final documents in randomized order without workflow labels and judged the wording change not to change the policy. It shared a model family with the author, not a context. This was not independent human validation.

In the reasoning-only trial Luna objected to the heading despite also saying no heading correction was needed. The author still removed the status and added the cost. We cannot credit that repair to accurate reviewer feedback. The specification and facts were also available to the author.

## Usage and economics

Reported input/output units per workflow and stage model, including rechecks. A dash means no call. Don't sum unlike provider accounting as though it were dollars.

| Draft / workflow | Jev | Luna | Author |
| --- | ---: | ---: | ---: |
| Conforming / Jev | 6946/1050 | — | — |
| Conforming / reasoning | — | 1500/11 | — |
| Conforming / hybrid | 6946/1050 | — | — |
| Defective / Jev | 28786/4932 | — | 1565/90 |
| Defective / reasoning | — | 2993/126 | 1477/176 |
| Defective / hybrid | 28994/4932 | 1494/167 | 1580/106 |

The prediction of faster first review by Jev held for this pair. Reasoning did not reduce rework: all three needed one correction. The hybrid bypassed reasoning on the conforming document and on the repaired one. The author alone took 8.74 seconds on the reasoning path versus 3.32 on Jev, so the whole timing difference is not a reviewer effect. Subscription charges per call and comparable prices were unavailable. **Neither first-pass nor total financial cost superiority is established.**

## Second commissioning run after a guard change

The first runner treated any structured rejection as authorization to revise, even one saying no correction was needed. The revised runner treats an explicit disclaimer of required changes as incomplete. This is a narrow consistency check, not a guarantee of sound reasoning. We also retained invocation settings and partial provider outputs, and changed replay to flag an incomplete final write. The first run lacks those extra fields. Keep the runs separate.

Second archive: `run-DE9T6v`. Same two starting packets and role assignments. Times are seconds; usage cells are reported input/output units. As before, independent scoring was a separate fresh model session with randomized identifiers. All four distinct final texts across these six trials were judged correct.

| Draft / workflow | First review | Total | Repairs | Calls | Jev | Luna | Author |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Conforming / Jev | 0.176 | 0.177 | 0 | 1 | 6946/1050 | — | — |
| Conforming / reasoning | 2.502 | 2.503 | 0 | 1 | — | 1500/11 | — |
| Conforming / hybrid | 0.352 | 0.352 | 0 | 1 | 6946/1050 | — | — |
| Defective / Jev | 0.354 | 4.144 | 1 | 4 | 28786/4932 | — | 1565/90 |
| Defective / reasoning | 2.652 | 29.482 | 2 | 5 | — | 4547/357 | 3192/379 |
| Defective / hybrid | 3.405 | 10.006 | 1 | 5 | 28786/4932 | 1494/101 | 1463/143 |

Jev found both intended defects. Luna initially reported R5 alone, then requested another revision. In the hybrid, the correct first diagnosis (R3 and R5) was replaced by a heading objection (R2). The unchanged heading already used the correct number. The author repaired the actual defects anyway. This tests **replacing** Jev's diagnosis with a fresh review, not whether a second reviewer could improve Jev's feedback by examining it. Do not attribute the timing difference to the guard: its trigger did not recur in this run.

## Third commissioning run: accepted but not correct

The first two versions did not independently check heading objections. For the third live acceptance run (`run-i6GjJi`), we retained the governing rejection but blocked a repair for an R2 complaint when the number, heading and sections already conform. We also froze SDK and model settings before execution. Neither guard fired in this run. These are setup changes, not randomized treatments. Do not pool the runs as independent samples.

| Draft / workflow | First review | Total | Repairs | Calls | Jev | Luna | Author | Independent check |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Conforming / Jev | 0.167 | 0.168 | 0 | 1 | 6946/1050 | — | — | Correct |
| Conforming / reasoning | 3.347 | 14.655 | 2 | 5 | — | 4572/201 | 2988/254 | Correct after unnecessary work |
| Conforming / hybrid | 0.172 | 0.173 | 0 | 1 | 6946/1050 | — | — | Correct |
| Defective / Jev | 0.368 | 3.631 | 1 | 4 | 28786/4932 | — | 1565/90 | Correct |
| Defective / reasoning | 3.388 | 27.603 | 2 | 5 | — | 4550/603 | 3018/269 | Policy weakened |
| Defective / hybrid | 2.958 | 17.549 | 2 | 9 | 43964/7442 | 2997/191 | 2940/309 | Correct |

**Five of six final outcomes met the intended policy; all six passed their workflow.** A separate fresh scoring session inspected five distinct texts. We checked the adverse case against the original and both revisions. The reasoning-only reviewer initially cited rationale and cost, not the status field. The first revision still required restoring in an empty environment and retrieving a representative record. The next review treated those conditions as replaceable implementation details under R7. The author replaced them with general recovery verification and the reviewer accepted it. A future operator could now skip the agreed demonstration.

The hybrid's first Jev review caught both defects, but the governing Luna response only identified R5. A second correction was needed for the status. Jev alone identified both in one review. The reasoning-only arm also rejected the conforming control. These observations count against the lower-rework prediction on this case.

**Limitation:** the author and reviewers saw the evolving draft and fixed facts, not a separate immutable statement of which conditions the steward requires. The scorer had the intended policy as a reference. This could explain the divergence. This prompted a separate follow-up with the same explicit intent available to both roles at every round, keeping the defect key private. Distinguish preserving the agreement from merely satisfying document style.

## Commissioning with a fixed statement of intent

In `run-Rgj4o3` we added the two binding conditions to the shared facts for every arm and round, separate from the edited text. We did not tell participants which defects were seeded. A repair instruction to move or remove the agreed recovery conditions now triggers a clarification hold, not a silent override. It did not fire in this run. Keep this comparison distinct from the previous version; the guard, context and execution time changed.

| Draft / workflow | First review | Total | Repairs | Calls | Jev | Luna | Author |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Conforming / Jev | 0.172 | 0.173 | 0 | 1 | 6987/1050 | — | — |
| Conforming / reasoning | 1.231 | 1.231 | 0 | 1 | — | 1540/11 | — |
| Conforming / hybrid | 0.230 | 0.231 | 0 | 1 | 6987/1050 | — | — |
| Defective / Jev | 0.269 | 3.822 | 1 | 4 | 31325/5412 | — | 1605/90 |
| Defective / reasoning | 3.498 | 7.990 | 1 | 3 | — | 3096/155 | 1572/113 |
| Defective / hybrid | 4.823 | 8.644 | 1 | 5 | 31572/5412 | 1534/139 | 1567/108 |

All six final outcomes were judged correct by the independent scoring session (four distinct texts). Jev again identified R3 and R5. The two governing reasoning reviews initially cited R4 and R5, not the status field. Both authors still removed it. The result supports keeping intent fixed as an input to future tests; it does not prove that the extra context prevented policy drift. No participant saw the scorer's decision.

After the fourth run, the guard was broadened to hold any R7 objection on this fixture, rather than checking for particular verbs. All four archives retain their original rules and verdicts. The broader hold was exercised in simulation, not another live comparison. No R7 objection occurred in run-Rgj4o3. This is a fixture-specific safeguard, not a general policy for other decisions.

## Reconstruct and decide

| Comparison | Evidence identifier |
| --- | --- |
| Initial | `run-OCyaJA` |
| Explicit disclaimer check | `run-DE9T6v` |
| Heading check, including the false acceptance | `run-i6GjJi` |
| Fixed policy in shared facts | `run-Rgj4o3` |

Each identifier covers its own independent scores by final document hash. Use the [run guide](../../software/document-trials/guide.md) to reproduce the report offline. Inspect the third comparison’s reasoning-only trial on the defective draft: the report shows both accepted and incorrect. No software tasks ran.

The runner used the decision-fit working candidate based on b6a66d7, not the unmodified baseline. We reproduced the first two console reports byte for byte. The final live acceptance scenario verified the new archive and source hashes. The offline walkthrough matched role inputs, usage and independent assessments. A truncated copy of the journal tested interruption handling, not a live outage.

Do not choose a default reviewer from this pair. These examples were used in reviewer development, there was one pass per workflow, and the run order was fixed. Next, get an independent reader to distinguish harmful from merely different edits and estimate comparable prices or measured quota use before attempting an economic ranking. Keep held-out cases separate from further tuning.
