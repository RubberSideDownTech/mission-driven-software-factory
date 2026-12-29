# What a grader receipt can and cannot establish

28 December 2026 · [Experiment brief](../experiments/scb-receipt-discovery.md) · Two questions from the earlier local study [A passing diagnosis has no next source](2026-12-28-scb-checkpoint-construction.md). Does thinking about construction elicit more of the rules? And if a step must produce something before the next step can act, what mistakes disappear?

## Asking before seeing the answer

The [earlier proposal](2026-12-14-properties-and-counterexamples.md) was to use counterexamples both in discovery and in tests. We gave four fresh agent readers a successful first coding task, a separate test service reporting 2/2 and the next task starting with that code. No source, acceptance criteria, tools or answers. Each could ask five questions about starting the next task and its inputs. One reader per model used contrasting examples; another also considered what each step must produce to permit the next action.

We looked for six known distinctions, not how much the readers wrote. We credited questions proposing alternative versions as source identity questions. We required an explicit *passing* result after an unfinished implementation for the diagnostic case. These are judgments. A reader who asks about timing out with identical code might elicit the same information in conversation without spelling it out.

- Both Astra readers asked about failing grades, missing results and which source to carry. The two readers covered the same three distinctions. In this pair, only the reader with the construction prompt asked whether a passing grade still applied after edits.
- Only the Opus reader with the additional instruction explicitly contrasted finishing with timing out despite passing every test. But the edit-after-testing question went the other way here: the examples-only Opus reader asked it and the construction reader did not. Both got credit for asking which version to carry. That broad category hid the tradeoff. The examples-only Opus reader exceeded the 160-word limit (171 excluding numbering). Treat this pair as descriptive, not confirmation of the prediction.
- None of the four asked whether previous feedback or notes can travel to the next worker, or about an independent operational stop despite success.

After seeing those misses we tried a targeted follow-up with two new readers. Start from the next worker: what should it refuse to receive, and when should the controller refuse to start it even if earlier steps report success? We also reminded readers to aim below the word limit. Both now asked about excluding feedback. One distinguished two passes out of two expected checks from the same report when three were expected. Contrary to the predicted tradeoff, the new Opus response covered the diagnostic case too. Neither raised an independent operational stop such as exhausted budget or unconfirmed disposal.

This is a prompt pilot, not a comparison of model quality or evidence that experts would volunteer the missing rules. The targeted follow-up hints at the answer. The key reflects known SCB behavior and does not value all new questions, such as whether a later regression should affect advancement. Only the questions were new. No expert supplied new policy.

## Building after seeing the answer

[AC-5 through AC-8](../../stories/evaluate-one-scb-problem-with-fabro-a78ab8d1-935f-4157-8f1a-e9b2b096e3e4.md#ac-5) distinguish a valid evaluation from permission to proceed. In the preceding TypeScript experiment a successful callback returned nothing. A programmer could remove the call to the isolated grader and the callback would still appear successful.

We compared that controller with a version whose grading callback had to return a result. In the experiment the isolated grading adapter issued it only after the [original verdict checks](../../software/scb-problem/cli/isolated-grade.ts#L133-L147), [release check when required, source checks and recording step](../../software/scb-problem/cli/isolated-grade.ts#L171-L181). The links show the reference code, not the experimental receipt. Its class has a private field. The controller checks the mode and expected output directory. The receipt does not itself authorize continuation: a valid diagnostic still stops, a normal 0/2 can continue, and archival and time checks still apply.

| Deliberate edit | Earlier callback | Receipt required |
| --- | --- | --- |
| Skip isolated grading and return nothing | Compiled, 8 tests failed | Compiler rejected missing result |
| Catch the grading failure and return nothing | Compiled, 4 tests failed | Compiler rejected missing result |
| Remove the submitted or retained source check, separately | Each compiled, 1 test failed each | Same |
| Omit the completed measurement | Compiled, 3 tests failed | Same |
| Attribute a grade to a checkpoint instead of an attempt | Compiled, 5 tests failed | Same |

**What was the private field buying?** In a follow-up we removed just that restriction, keeping the public fields. The first two edits still failed compilation. But now returning a matching-looking object instead of calling the grader compiled. Eight tests failed. With the private field this substitution failed compilation specifically because the object lacked that field. This protects against an ordinary programming mistake, not hostile code.

**What still ran?** A local-mode result in the isolated path or a receipt naming the wrong directory compiled. In the normal 0/2 probe, the new runtime guard stopped both before the second launch. In a separate combined edit we deleted both source checks and the completed record but left the issuer returning a receipt. That compiled and the simulated 0/2 run reported success. The measurement still said started. The tests caught that inconsistency *after* the action. The type constrains the caller, not the honesty of the issuer. It does not bind an attempt identifier, guarantee unchanged bytes over time or stop a programmer skipping archival.

## Scope and next test

The receipt arm added 26 net implementation lines over the earlier local plain arm based on `bfdc560`. We moved the test doubles in both arms to just below the adapter: the external invocation and verdict validation are simulated, the grade record and source digest checks run. Each healthy version, including the follow-up with public fields, passed `bun check --no-script` and the same 40 selected Bun tests, including 14 controller cases. Run help agreed. No live work, private catalog acceptance, full CLI suite, or tests of actual worker disposal. These are small selected edits, not a defect rate.

Exact replication requires the experimental controllers and synthetic tests from the private SCB receipt study for this date. The frozen question key, replies and scoring notes distinguish the original pairs from the targeted prompt. The plain control is the earlier local controller plus its outcome module, not raw Git. Compare each healthy version with each of its variants in the second batch (Bun 1.4.5, restricted Linux exports). The first batch lacks the public-field comparison. Separate single-case observations record whether a second launch occurred.

Keep the distinction between **what happened**, **who can attest to it** and **what that permits now**. Next, ask a fresh reader to speak for the operator who can still stop an otherwise valid handoff. Use a different workflow with preselected cases and a fixed question budget. If it mainly adds irrelevant restrictions or misses valid continuations, don't turn the prompt into a required discovery step.
