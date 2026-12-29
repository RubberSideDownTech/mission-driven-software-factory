# A passing diagnosis has no next source

28 December 2026 · [Prior design](../experiments/scb-checkpoint-construction.md) · Local experiment on the SCB checkpoint controller. We wanted to know what a compiler could rule out **before** running a behavioral check. The earlier analyzer work studied whether a report was right. Here we observed the next action as well, looking for counterexamples as in [Properties and counterexamples](2026-12-14-properties-and-counterexamples.md).

## The distinction worth keeping

A completed checkpoint with a valid normal 0/2 grade can supply the next checkpoint. A timed-out implementation with a 2/2 diagnostic grade cannot. An interrupted evaluation has no valid grade at all. Retaining a grade for inspection is different from being allowed to use its source. Even with a normal grade the remaining archive, safety and time checks can still stop the run.

We started with `bfdc5601e8768daa65a37ae01a0afea134357452`. In the [original controller](../../software/scb-problem/cli/run.ts#L288-L305) at that revision, a conditional return separates the diagnostic stop from assigning a path. The experimental TypeScript domain model gives only the normal outcome a source, wrapped in a class with a private field. The other alternatives carry a diagnostic reason or a failure. The index still records diagnostic evidence. A second arm keeps this design and uses Effect 4.2.2 for the synchronous evaluation callback, its failure channel and its required service. Both use the same modified controller and the same synthetic tests. The experimental controllers and their tests are not included here.

## What failed where

We made the changes below separately. “Test” means the change compiled and an assertion exposed the wrong behavior. “Type” means the component type check rejected that use; we didn't run the broken version. The columns are not a general measure of defect coverage.

| Deliberate change | Original | Domain TS | Domain TS + Effect |
| --- | --- | --- | --- |
| Remove the stop on a valid diagnostic | Test | Type | Type |
| Assign the grader directory directly as the next source | Test | Type | Type |
| Treat a timeout with a snapshot as a completion | Test | Test | Test |
| Build the path with the wrong subdirectory inside the trusted code | Test | Test | Test |
| Omit the isolated grader call | Test | Test | Test |
| Swallow an isolated grader failure | Test | Test | Test |
| Always pass an empty start to the launcher | Test | Test | Test |
| Reset the stored start to null unconditionally | Test | Type* | Type* |
| Follow-up: reset it only in isolated mode | Test | Test | Test |

The first two results matched the prediction. Remove the diagnostic stop and the compiler asks how to get a source from an outcome that has none. A directory string cannot stand in for a normal source. But the wrapper cannot check the bytes behind a path. We deliberately built a wrong path *inside* the wrapper and both new designs still compiled. The next launch failed to read the marker. Likewise, a callback that silently skips grading can return normally. A typed success is only as trustworthy as the code that constructs it.

\* The unconditional reset left the variable always null. TypeScript objected to accessing a path on `never`, not to assigning null. The conditional reset disproved the stronger reading: it compiled and lost the carried source on the isolated 0/2 case. A check at the assignment would need to distinguish initial input from a later handoff; the launch interface still accepts null.

## A mistake that escaped every arm

After the comparison we tried adding a feedback file to the graded source after choosing it for continuation. [AC-5](../../stories/evaluate-one-scb-problem-with-fabro-a78ab8d1-935f-4157-8f1a-e9b2b096e3e4.md#ac-5) allows only the exact graded tree. Yet all three versions compiled and all 12 synthetic tests passed on each. We read the expected marker but never looked for anything else. We changed the observation to the exact directory listing and marker bytes of our one-file fixture. The simulated second launch still received both files. The stronger check detected that handoff afterward in three tests per arm, without adding a test case. It did not prevent it. This is a limit of the original synthetic checks, not a production defect or a finding about the existing acceptance suite.

## What Effect added and what it did not

Removing the unavailable branch failed compilation in both new designs. Omitting the evaluator failed for different reasons: a missing ordinary parameter in one, an unsatisfied service requirement in the other. These interface-specific changes have no identical baseline edit. The Effect module was 54 lines versus 40 for plain TypeScript, plus a dependency. It exposed requirements and expected failures in the program type, but we found no additional prevention on the shared edits.

There was a surprise in the first Effect version. We removed the failure handler but kept the call to `Effect.runSync`. It compiled: that runner accepts a program with a nonempty error channel. Four tests failed, including one where the retained reason became `[object Object]` instead of identifying the grading interruption. We then required an explicitly handled `Effect.Effect<Grade | Unavailable>` before execution. Repeating the edit now failed the type check: `Unavailable` was not assignable to `never`. The [Effect type](https://effect.website/docs/getting-started/the-effect-type/) describes the channels. We checked the runner signature in the installed version's `dist/Effect.d.ts:18627` and tested the omission rather than assuming handling was mandatory.

## Scope and next decision

Each healthy arm passed `bun check --no-script` and 38 selected Bun tests including 12 synthetic controller cases. Run help and an invalid assembly-line request agreed. We exercised the real controller, source marker and retained index with simulated catalog, launcher and grader boundaries. A 0/2 here is a controlled successful return with a recorded score. We did not verify external grading, general tree identity, resource disposal, the private catalog acceptance suite or the entire CLI test suite. No live workers ran. These checks support an experiment, not replacement approval.

For replication, the private SCB checkpoint construction study for this date holds the design snapshot, lockfiles, source variants, test revisions, commands, hashes, type diagnostics and failures. Use the initial plans with round one, then the revised plans with round two. Compare the healthy version in each arm to each single edit. Round two added the conditional reset probe and the stricter Effect boundary. Compare the subsequent feedback probe before and after changing the observation. The final batch repeats the complete comparison with this stronger observation. All arms used Bun 1.4.5 in restricted Linux exports with no network or credentials during execution.

For this decision I would keep the plain outcome model as the simpler starting point. Test a second operation with independently provided services before judging Effect's value. In discovery, ask **what does this outcome let the next actor do, and who establishes that fact?** Here the next useful challenge is whether the grading adapter can supply proof of a valid verdict instead of merely returning without an exception. The [receipt study](2026-12-28-scb-receipt-discovery.md) takes up this question. Neither the compiler results nor the synthetic checks establish that a fresh team could have discovered this model in advance.
