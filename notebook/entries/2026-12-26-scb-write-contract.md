# Who chose the blocked path?

2026-12-26 · The [paired regrade](2026-12-26-scb-regrade.md#which-measurements-can-we-use) left seven checkpoint measurements on hold. Before changing the grader again, we asked whether a test required the blocked location or a program chose it.

We compared the denied destinations with the pinned requirements, test inputs and submitted path construction. An independent read-only check reached the same distinction:

- **Test-selected file.** A command supplied by the test writes a temporary file and reads it back. The test expects the command to succeed. The destination appeared in the test, not in the submission. Changing the program’s default scratch directory would not redirect that absolute path.
- **Program-selected sibling.** Two calls needed the program to create an artifact. The submission derived a directory name from the test directory. The requirements left the default location open. The test did not request that particular sibling, but that does not make the program’s choice incorrect.

**Test the operation, not just the permission message.** A local synthetic child could read its input but could not create the requested file in a numbered test directory under the original guard. With the [revised guard](../../.devcontainer/offline/guard.c), it could create, update and remove that file. The [same control](../../software/scb-problem/cli/fixture-writes.spec.ts) still rejected creating a sibling and writing to another test or the audit record. That is the expected boundary for this repair, not a solution to either remaining case.

For the next isolated controls, try the fixed write and readback in a private temporary filesystem, and sibling creation under a private parent. Check that another invocation’s files and the grader’s evidence stay protected. Do not grant the shared parent. If we cannot support a required operation safely, report the limitation and withhold the measurement.

**Evidence and limits.** In the private December 23–26 calibration record, match the held diagnostics with the frozen submissions and pinned catalog. Check adjacent command fragments together: a line-by-line search initially missed the redirection. The local comparison used the CLI guard before and after the fixture repair and a trusted stand-in for uv, not a grading worker. We did not rerun the held submissions or determine how their scores would change.

## 27 December: One blocked write cost five strict solves

We expected the five failures with the fixed-path denial to clear, with no changes to other test outcomes. We graded all six original submissions from the withheld problem again at `0d435b5`. **The same test went from failing to passing at five checkpoints.** SCB counted it under functionality once and regression four times. That is one recurring failure, not five independent implementation mistakes.

| Six checkpoints | Earlier held grades | Private temporary files |
|---|---:|---:|
| Tests passed | 600/608 | 605/608 |
| Strict solves | 0 | 5 |
| Isolated solves | 4 | 5 |
| Core solves | 5 | 5 |

The last checkpoint stayed at 67/70. No other outcome changed. We did not run another doer. We matched the source digests, offline package, evaluator, collection and test identities. Erosion and verbosity were unchanged. The wrapper, filesystem layout and time limits also differ from the [earlier grades](2026-12-26-scb-regrade.md). This was a targeted repair check, not a controlled estimate of the effect of a single setting.

The unprivileged grader could not set up a user mapping. Instead, the supervisor prepared a private filesystem before dropping privileges. Each guarded submission command got fresh temporary storage. In the [synthetic check](../../software/scb-problem/fabro-grade/private-tmp.feature), 37 commands independently created and read back the same fixed filename. This does not support sharing that file between commands or creating a sibling in the shared test directory.

**Updated partial reference:** adding these six to the earlier 188 gives 194 of 196 checkpoints across 36 problems: 26 strict, 42 isolated and 112 core. One sibling-write measurement remains withheld. One implementation is unavailable. These grades span different conditions. Do not use them as a uniform comparison with the leaderboard or a new workflow.

To retrace the result, use the private 27 December temporary-file repair record. Match the six sealed inputs against the original roster and the held grades. Compare the native outcomes by test identity, including unchanged failures, and check the guard receipts and scorer reports. Each grade ran on a separate offline worker. Fabro confirmed removal for all six. We did not independently verify provider inventory or lifetime enforcement.

## 27 December: A file has to survive until the test reads it

We revisited the last withheld grade. The program chose a directory beside its test directory. We expected a private parent to let the program create the output. We did not know whether either affected test would pass.

**Our first repair failed.** The two permission errors disappeared at `c6bfd43`, but the score stayed at 285/304. We had deleted the output as soon as the program exited. One test then found nothing at the expected path and the other could not open the file. Counting permission errors or comparing pass totals alone would have missed the problem.

At `8f51374` the program still had no write grant to the shared parent. The [guard](../../software/scb-problem/cli/fixture-parent.ts) handed two new directories to the evaluator after the commands returned. **Both affected tests passed.** Core rose from 3/4 to 4/4 and functionality from 49/54 to 50/54. The other 302 outcomes stayed the same. At 287/304 this checkpoint earned a core solve, not an isolated or strict solve.

We used the same sealed submission and historical offline package, with no new implementation. We checked collection, test identities, tool settings and quality scores against the held grade. To retrace the result, compare the two private 27 December sibling diagnostics with that grade, including the failure details, guard records and removal receipts. Keep the first diagnostic out of the reference.

The [local check](../../software/scb-problem/cli/fixture-writes.spec.ts) now reads the file **after** the command returns and rejects conflicting names and links. The initial live control also exposed a check that missed abbreviated output. We corrected the check and replayed its assertions on the retained report. The [expanded live control](../../software/scb-problem/fabro-grade/private-tmp.feature) then passed at `8f51374`, with 37 sibling handoffs. Fabro confirmed removal for both controls and both grades. This supports the [documented serial case](../../software/scb-problem/fabro-grade/deployment.md), not shared writes or persistence between submission commands.

**Calibration coverage: 195 of 196 checkpoints, all 36 problems.** We now have a measurement for every implementation produced: 26 strict, 42 isolated and 113 core solves, with 22,999 of 32,191 test outcomes passing. One implementation was unavailable and has no grade. The measurements still span different conditions. Use them to investigate failures, not as a uniform control for a new workflow.
