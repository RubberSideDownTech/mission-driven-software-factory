export const analyzeHelp: string = `Usage: scb analyze --run <dir> --output <dir>

Reconstruct a retained SCB experiment from its evidence, whether the run
completed or stopped. Analysis reads the run without modifying it, launching
workers or regrading submissions. No credentials or grading tools are needed.

Required arguments:
  --run <dir>     Retained experiment directory containing problem-run.json.
                  The index points to the evidence used to reconstruct the run.
  --output <dir>  New or empty directory outside the retained run. The command
                  saves report.json here. A path that uses '..' after a
                  missing directory is rejected.

Example:
  scb analyze --run ./trial --output ./analysis

Missing arguments, nonempty output, or output resolving inside the run are
invalid invocations (2). An unreadable run index is an operational failure (1).
A version 1 index with a run ID is required; unversioned indexes are rejected.
These errors leave the retained run and any existing output unchanged. A readable
stopped run can still produce a report when some observations are unavailable.

The command prints the report location. The report identifies the indexed run
and lists checkpoints in planned order, with selected verdicts and available
v1 attempt and measurement records. Each checkpoint's verdict observation
shows the evaluation state and indexed path. A null path means no link was
recorded. An unselected link is evidence only; a selected link with null data
has an unavailability reason. Report links to verdicts, measurements,
and attempt records are relative to the run directory. Links inside a retained
attempt record, including startingFiles and nativeEvidence.path, are relative
to the directory containing that record's attempt.json.

Correctness uses selected verdicts to show strict (all categories), isolated
(excluding Regression) and core (Core only) test counts and pass rates.
For pinned-offline runs or verdicts with a collection hash, inventory checks
the native report.json beside the selected verdict. Both catalog and evaluator
revisions must match the supported pins for that check.
A reconciled inventory shows collected IDs, executed outcomes (including
skips) and executionOnly outcomes absent from collection. All outcomes count
as SCB recorded them. Missing or inconsistent evidence makes correctness
unavailable. Older aggregate-only verdicts retain counts with inventory
not_checked; those counts are not a verification of individual tests.
A checkpoint with no tests in a metric does not solve that metric. Diagnostic
grades are shown separately and do not earn solve credit. A usable v1 verdict
without a recorded grading purpose has kind "unknown": its counts are shown
but earn no solve credit. A run's solve percentages use the planned checkpoint count,
not just observed grades; they are null when no usable normal grades were
observed. Coverage counts normal, diagnostic and unknown-purpose grades
separately. A whole problem is solved only when every planned checkpoint earns
a strict solve. For standalone evaluation, whole-problem status is not applicable.
For stopped runs, run.reason gives the recorded stop reason. Each checkpoint
keeps its indexed implementation and evaluation states separate from its
grade. A partial evaluation is not a verdict and a diagnostic pass does not
change a stopped run into a completed one. No published scoring policy for
diagnostics is assumed.

For each indexed attempt, launcherResult inspects its retained result.json.
Only a valid matching result supplies a launcher outcome. If the result is
missing, unreadable, malformed or mismatched, or its file path cannot be
safely resolved within the run, its outcome is null. The indexed stop reason
and any readable attempt record remain available. Snapshot and
evidence links in a reported launcher result are relative to its result.json.
run.elapsedMs is recorded controller time in milliseconds or null. Null or
unavailable records are not zero measurements.

Before using a measurement, check unverifiedSubmissions. It lists checkpoints
where a selected verdict or an indexed submission artifact lacks a matching
archive and checksum. Withhold those measurements from comparisons. Correctness
and quality still describe the recorded results, not verified submissions.
For each such check, submissionCheck shows matched, mismatch or unavailable,
the expected and actual SHA-256 when readable, and the reason for a gap.
It is null without a selected verdict or either artifact link. The checksum
must contain the lowercase SHA-256 of the indexed archive bytes, two spaces,
submission.tar and a newline. No archive is extracted. A match does not prove
origin, which files ran or continuity between checkpoints. Analysis does not
rerun scoring tools.

usage.implementation and usage.grading each list checkpoints in plan order.
Read their attempts in the same order as the common attempt records or the
measurement's graderAttempts, including retries and diagnostic work. No stage,
dump or inspection copies are added. Use the common runId, not a provider ID.
For implementations compare requested and observed provider, model and effort
separately. See the original record for inputs, source, configuration, outcome
and nativeEvidence; no vendor fields supply missing usage.

Each role has checkpoint and run totals. elapsedMs sums attempt durations,
not controller time. Token counts (input, output, cached, reasoning) are
separate; do not add potentially overlapping counters. apiChargeUsd sums
recorded USD charges only when every contributing attempt explicitly reports
billingBasis "api". Subscription usage is not comparable API spend.
Missing or invalid values, including legacy gaps, make that total null.
No attempts means null totals. Explicitly unstarted work adds nothing.
A missing checkpoint result, missing expected record, ambiguous identity
or repeated runId within a role makes affected checkpoint and run totals null;
see unavailable on the checkpoint. Never substitute zero for null.

Check sourceContinuity separately before comparing runs. It compares the
preceding checkpoint's indexed gradedSource (relative to the run) with the
first indexed attempt's startingFiles, not its assets or a retry. The tree
digests cover names, bytes, modes and links. Expect matched; withhold a
handoff with mismatch or unavailable evidence. Null means the first checkpoint
or no line-driven work indicated. Comparing retained trees does not prove what ran.

quality summarizes the pinned scb-check report over normal grades. Each
metric gives its mean fraction and contributing checkpoint count. Erosion
and verbosity use the scorer's ratios; astGrep and clone divide separate
flagged line counts by total LOC. Checkpoint quality.unavailable explains
missing or degraded observations. With an AST-Grep warning, verbosity and
astGrep are null even when the raw qualityReport contains zeros. Preserve
quality.stderr.log beside quality.json. Incompatible or missing evidence
does not contribute to means.

--help prints this guidance and exits 0 without reading run evidence,
starting workers or writing output.

Exit statuses:
  0  Report written, even if the retained run stopped or tests failed.
  1  Analysis could not complete.
  2  Invalid invocation.
`;
