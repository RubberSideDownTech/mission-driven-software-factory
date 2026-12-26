# Who chose the blocked path?

2026-12-26 · The [paired regrade](2026-12-26-scb-regrade.md#which-measurements-can-we-use) left seven checkpoint measurements on hold. Before changing the grader again, we asked whether a test required the blocked location or a program chose it.

We compared the denied destinations with the pinned requirements, test inputs and submitted path construction. An independent read-only check reached the same distinction:

- **Test-selected file.** A command supplied by the test writes a temporary file and reads it back. The test expects the command to succeed. The destination appeared in the test, not in the submission. Changing the program’s default scratch directory would not redirect that absolute path.
- **Program-selected sibling.** Two calls needed the program to create an artifact. The submission derived a directory name from the test directory. The requirements left the default location open. The test did not request that particular sibling, but that does not make the program’s choice incorrect.

**Test the operation, not just the permission message.** A local synthetic child could read its input but could not create the requested file in a numbered test directory under the original guard. With the [revised guard](../../.devcontainer/offline/guard.c), it could create, update and remove that file. The [same control](../../software/scb-problem/cli/fixture-writes.spec.ts) still rejected creating a sibling and writing to another test or the audit record. That is the expected boundary for this repair, not a solution to either remaining case.

For the next isolated controls, try the fixed write and readback in a private temporary filesystem, and sibling creation under a private parent. Check that another invocation’s files and the grader’s evidence stay protected. Do not grant the shared parent. If we cannot support a required operation safely, report the limitation and withhold the measurement.

**Evidence and limits.** In the private December 23–26 calibration record, match the held diagnostics with the frozen submissions and pinned catalog. Check adjacent command fragments together: a line-by-line search initially missed the redirection. The local comparison used the CLI guard before and after the fixture repair and a trusted stand-in for uv, not a grading worker. We did not rerun the held submissions or determine how their scores would change.
