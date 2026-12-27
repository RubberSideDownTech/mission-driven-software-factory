# When should a setup warning stop grading?

2026-12-24 · During calibration with [SlopCodeBench](../../domain/references.md#agentic-knowledge--open-source-prior-art), the native test runner continued after a setup warning and reported no infrastructure failure. The factory rejected the setup because an initialization command returned a nonzero exit code. We had a test summary, but we did not collect a complete grade. We left the checkpoint unscored.

The earlier [commissioning trial](2026-12-22-scb-commissioning.md#what-replay-missed) showed that a successful exit could hide a missing measurement. This time a nonzero exit did not, by itself, show that the factory had interfered. Neither exit code answers the question we need to ask: **did the benchmark measure what we agreed to measure?**

For this calibration, we needed to distinguish how SCB judged the submission from whether we could trust the measurement. Test the distinction with two synthetic cases: a project that is already initialized, and a worker missing a dependency the benchmark requires. In the first case, preserve the warning and the benchmark’s verdict if execution and evidence are intact. In the second, report the missing prerequisite rather than a submission failure. A warning alone settles neither case.

**Evidence and limits.** The private December 24 calibration record, under “existing project rejected before grade collection,” identifies the worker’s setup diagnostic, native test summary and missing grade package. Compare those with the [setup audit](../../software/scb-problem/cli/guarded-uv.ts) and [standalone grading promise](../../stories/evaluate-one-scb-problem-with-fabro-a78ab8d1-935f-4157-8f1a-e9b2b096e3e4.md#ac-2). We saw the partial summary before discussing the rule. It is not a target for the repair or a substitute for the missing grade.

## Follow-up, 2026-12-24: Did the program start?

The first repair recognized an already initialized project. Independent review identified a gap: a dependency declared only in the project file might first be resolved when launching the program. A protected launch command could return an error before the program ran. The benchmark could then report failed tests.

We used a synthetic program that called an imported library before deliberately exiting with code 7. We expected a failing grade, not a failed evaluation. The first control failed to establish that the program started. Two separate checks explained why a simple warning exception was insufficient:

- **Offline resolution.** The cache contained the library for Python 3.12. A synthetic project supporting Python 3.11 and later also needed a resolver record for 3.11. Adding that record let the offline resolver select the same library version. It did not establish that the isolated launch worked.
- **Project location.** An isolated diagnostic showed that an explicit project argument directed the launcher back to a read-only directory. The write guard correctly denied creation of the environment. We mapped the selected project to its matching guarded copy rather than relaxing the guard.

The ordinary launch and the explicit selection each produced a native failing verdict with the expected program exits. A deliberately unavailable project dependency prevented grade collection on both paths. With a separate requirements file, we also checked that the installation succeeded in the selected copy, not just somewhere on the worker.

We collected a complete grade for the original submission without changing its bytes or asking for another implementation. Its test counts differed from the partial summary. We changed the offline cache and the audit before collecting the grade, so the difference cannot tell us which condition affected the earlier run. The explicit-path repair was tested separately, after this recovery.

**How to retrace it.** The private December 24 calibration notes identify the synthetic control results, guarded command records, source digests and worker removal receipts. In each positive control, match the program exits with the environment confirmations. In each negative, look for the specific unavailable dependency and absence of a collected grade. Repeat those checks when changing the launcher or offline environment. A successful setup command alone is not enough.

## Follow-up, 2026-12-24: Are we testing the right launcher?

A later recovery challenged our choice of control. After we filled another gap in the offline resolver records, our synthetic program reached its deliberate exit on the ordinary launcher. We expected the dependency to be available for grading. Instead, the grader resolved the dependency but could not confirm an installed environment. We still had no grade.

The affected launcher selected its project through an environment variable rather than a command argument. We tried the synthetic program on that launcher. Before the repair, the environment check failed there too. We then routed the variable to the matching protected copy, keeping the synthetic source, launcher and offline package fixed. Every invocation reached the deliberate exit, and the benchmark returned a failing verdict. A separate control with a deliberately unavailable dependency still produced no grade. We then collected a grade for the unchanged sealed submission.

**Choose a control that takes the same path.** The ordinary control answered whether the worker could use the dependency, not whether this launcher used the environment we checked. For the next recovery, compare how the failing launcher selects a project with how the control selects it. In the private December 24 calibration record, compare the ordinary control with the before-and-after environment selector controls. Check the synthetic source and package digests, program exits, selected project confirmations and removal receipts. Those checks cover this launch path, not every way a project can start.

## Follow-up, 2026-12-25: What changed when the lock succeeded?

We had learned to check the oldest Python version a project supports. A synthetic project exposed a risk in stopping there: the resolver could succeed by selecting an older library for the interpreter we actually use.

The project supported Python 3.10 and later. We held the project, resolver and original offline package fixed and varied only the cached metadata for a dependency of a library. The newer version of that dependency required Python 3.11 or later. We wanted to preserve it on the Python 3.12 worker.

| Resolver records added | What the offline lock selected |
| --- | --- |
| Neither | No solution |
| For 3.11 only | No solution for 3.10 |
| For 3.10 only | Older library version across the range, including 3.12 |
| Both | Older version for 3.10, newer version for 3.11 and later |

We selected the two-record change. An offline installation check for the worker platform confirmed the intended newer version on Python 3.12. We did not test execution on the other interpreters. We also did not install the one-record alternative: its lock already showed the unwanted change.

**Compare the versions selected for the worker before accepting a cache repair.** The private December 25 calibration record includes the original failure, both single-record control results, the two-record lock and the target installation log. Inspect the Python version conditions in the lock, then compare the selected version with the original worker package list. A successful lock alone would have hidden the difference.

## Follow-up, 2026-12-25: Did two tests go missing?

We expected the benchmark’s collection count to match the number of test results. Our check stopped when the test runner reported two more results than the benchmark’s collection count. The benchmark reported no infrastructure failure. Its totals by category included both extra results.

The pinned evaluator builds a separate inventory before it runs the tests. Its inventory parser ignores lines containing a space. When merging the inventory with execution results, it keeps tests that ran but did not appear in the inventory. It counts them in their grading categories without changing the inventory count. A test in the inventory with no execution result would instead signal an infrastructure failure.

Two executed test identifiers contained spaces. We reconstructed the inventory from the execution report using the parser’s rule. The reconstructed groups and identifiers produced the stored inventory hash. We then compared **all** executed identifiers, groups and outcomes with the native verdict, including the two absent from the reconstructed inventory. They matched. We did not observe the original collection output directly. The evidence supports a difference in what the fields count, not two lost results.

**Check each record against what it represents.** The private December 25 calibration record identifies the pinned evaluator’s `evaluation/collection.py`, the execution report, native verdict and reconstruction checks. Compare the inventory hash separately from the graded outcomes. Keep the benchmark’s categories; do not remove results to make the totals agree. Withhold the measurement if identifiers or outcomes remain unexplained. Two totals can agree even when a result has been substituted.

## Follow-up, 2026-12-25: Could the program write the requested output?

We stopped calibration even though the benchmark had returned complete verdicts. While checking the difference between inventory and execution, we found setup errors that the benchmark counted as failures. Some reported permission denials in test temporary directories. The same pattern appeared in ordinary failed calls.

**What we found.** We screened the first 188 retained checkpoint reports for a permission denial naming a temporary path created under the evaluator’s pytest directory. An independent count found the same 61 reports across 18 problems. One more evaluation was already running. Its report also contained the signature. We retained all 189 reports and withheld the baseline. We did not change the benchmark’s verdicts.

The evaluator creates test directories outside the area where our write guard permits a program to modify files. A program may receive an absolute path to one of those directories. Giving the program its own writable temporary directory does not change that path.

We tested the distinction locally with a synthetic child and the same guard source. With no guard, the child could create a file in each test directory. With the guard, it could create a file in a directory inside scratch but not in a sibling directory representing the original fixture location. A separate protected sibling also rejected the write. This was a filesystem check, not a replay of the benchmark or a test on the grading worker.

**What remains unknown.** The count measures a diagnostic signature, not how many scores would change. Not every denied operation was necessarily required. A program that hides a write failure may leave no matching diagnostic. We therefore cannot clear the other reports by subtraction.

**Next check.** Before using scores, test a synthetic program through the isolated launcher with an output path supplied by pytest. Change only where pytest creates its temporary directories. Verify that required writes succeed, protected evidence stays immutable and one test cannot corrupt another’s inputs. Decide which frozen submissions to measure under the corrected conditions before observing replacement scores. Keep the original results separate.

**Evidence.** In the private December 25 calibration record, compare the retained failure diagnostics, independent path census and synthetic write-control results. Trace the evaluator’s temporary root in `evaluate.ts`, the child’s scratch directory in `guarded-uv.ts` and the allowed writes in `guard.c`. The earlier inventory checks establish what the benchmark counted, not whether the factory let the program perform the work.

## Follow-up, 2026-12-25: Which directory should be writable?

We changed the proposed repair. Moving the entire pytest directory under shared writable scratch would let one invocation change files belonging to another test. Instead, we left the evaluator’s directories in place. The guard grants access to an existing, numbered test directory identified by the evaluator’s arguments or working directory. The grant does not extend to its parent.

Independent review caught two ways a path check could give us false confidence. Resolving a path through an alias and then stepping up a directory can point somewhere different from simply removing those components from the text. Also, a relative path can identify the right directory at the time of the check but refer to a different location after the launcher changes working directory. We rejected ambiguous paths and preserved the caller’s working directory when relative fixture paths depended on it. Local synthetic checks exercised those cases and denied writes to protected files and a sibling directory.

**Isolated check.** We held the synthetic program, evaluator launch path and offline package fixed. The program used a supplied directory to create, read, update and remove a temporary file. It returned distinct nonzero codes for success, permission denial and no usable target. The first attempt to measure the original guard returned no usable result. After confirming worker removal, we obtained a complete comparison:

| Guard | Permission denied | File operations completed | No target |
| --- | ---: | ---: | ---: |
| Original | 102 | 0 | 0 |
| Revised | 0 | 102 | 0 |

Both completed evaluations reported a failing verdict, as intended. **The verdict alone could not distinguish a successful repair from no repair.** An independent witness matched the synthetic source hashes, individual launch records, exit codes and worker releases. The isolated comparison tested direct paths. It did not test every way a program can learn a path, such as reading it from standard input.

**Next measurement.** We selected all 189 frozen submissions for a paired comparison before collecting any replacement scores, including reports with no visible permission denial. Keep each submission and its offline package fixed. Compare categories and outcomes for every executed test, not just published totals or the collection inventory. Report changes in both directions. Other grading software changed during the original run, so a difference between measurements cannot by itself establish how much this guard change caused.

**Evidence.** In the private December 25 calibration record, compare the failed first attempt with the completed before-and-after write controls and independent witness. For the local checks, inspect the fixture-write tests and guard in the reviewed repair. The paired comparison plan identifies the original submissions and package digests separately from new implementation work.

## Follow-up, 2026-12-26: Can matching reports still describe an unusable measurement?

**Yes.** We expected the [inventory check](../../software/scb-analysis/inventory.ts) to reconcile the 189 original report and verdict pairs while rejecting a synthetic substitution that left counts unchanged. It did. This checks consistency between records, not whether the factory let the program do its work.

We read the retained JSON for the [paired comparison](2026-12-26-scb-regrade.md) without running submissions. On each side, 35 of 189 grades had 288 outcomes in total outside the reconstructed inventory. Those outcomes still counted among the 29,663 reported results on that side, including skips. The six grades with no earlier counterpart also reconciled: 14 of 2,528 outcomes were outside the inventory across five grades. Reading only the normal replacement directories would have missed seven reports. Use the recovery locations in the paired readout, not a directory count.

In the [relocated synthetic trial](../../software/scb-analysis/tests/ac-4.feature), swapping a pass and a failure between test identities withheld correctness without discarding the selected verdict. An [isolated handoff simulation](../../software/scb-problem/cli/acceptance/ac-6.feature) also rejected a different test with the same outcome. Keep the historical holds: both grading conditions produced internally consistent evidence despite the earlier write restrictions. Check required filesystem operations independently before using those measurements.

To retrace this, compare the private December 26 inventory readout with the final paired census. For each report, reconstruct collection membership, groups and hash separately from matching all outcomes. This check used the problem name in the verdict and the checkpoint from the roster. It did not authenticate the problem name independently, observe the original collection output or rerun the native grader.

## 2026-12-27: How we use SCB grades

Keep the native verdict. For the [SCB experiment](../experiments/scb-sol-medium.md), use a grade in a comparison only when the evidence supports that the agreed evaluator and settings ran on the intended submission, isolation held and the lab did not interfere with the required operations. Otherwise withhold the measurement and explain the gap. Do not turn an equipment failure into a failed test or award a pass for a test the program could not complete.

The [paired comparison](2026-12-26-scb-regrade.md) shows why this distinction matters: the original reports agreed with their verdicts even when the guard blocked writes. We considered making this a factory-wide rule. We kept it with the experiment instead. The evidence concerns this grading setup.
