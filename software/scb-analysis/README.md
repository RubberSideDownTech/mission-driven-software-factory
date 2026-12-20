# Offline SCB analysis

Run `../scb-problem/scb analyze --run ./trial --output ./analysis` from this directory,
or use `scb analyze --help` from the installed executable. Supply a version 1
index with a run ID. The report follows its checkpoint order and selected file
links. Verify the origin of the evidence separately from its fingerprint.

Correctness follows the test counts and solve rules from the
[pinned SCB metrics](https://github.com/SprocketLab/slop-code-bench/tree/de70a479acce7b565d2d0c772f48d7c881c15510/src/slop_code/metrics).
Each usable checkpoint observation includes passed and total test counts and a
fractional pass rate. At run level, `solved` counts full passes and `total`
counts planned checkpoints. `percent` is on a 0–100 scale, or null when no
normal grade is usable. Missing or inconsistent inputs carry a reason instead
of counts. Diagnostic grades and usable grades with no recorded purpose retain
their counts but earn no solve credit. The latter appear as `unknown` and
contribute to `observedUnknownPurposeCheckpoints`.

For interrupted runs, `run.reason` retains the recorded stop reason and
`run.elapsedMs` retains recorded controller time in milliseconds, or null if
unavailable. Checkpoint implementation and evaluation states come from the
index; neither a readable partial evaluation nor an unattempted checkpoint
is an observed grade. Timeouts remain visible alongside diagnostic passes.

Each indexed attempt has a `launcherResult` observation for
`attempts/<attemptId>/result.json`, separate from its common attempt record.
A readable v1 result with matching attempt ID can report a line outcome.
Unavailable, malformed and mismatched results have a null outcome and a
reason. The report retains the recorded stop reason and readable attempt evidence independently.
