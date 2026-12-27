import { analyzeHelp } from "../../scb-analysis/help.ts";
import { catalogRevision, listProblems } from "./problems.ts";
import { assemblyLineCatalog as catalog, executableLauncher, validateRequest } from "./preflight.ts";
import { parseWorkRequest, type WorkRequest } from "./request.ts";

const problemInput =
  "  --problem <id>       Problem ID; see `scb problems` for IDs and checkpoint counts.";
const checkpointInput =
  "  --checkpoint <n>    One-based checkpoint number within the selected problem.";
const lineInput =
  `  --assembly-line <id>  Choose a compatible line from the repository catalog:\n` +
  `                       ${catalog} (relative to the repository root).`;
const lineChoices = `Assembly-line choices:
  --assembly-line must be supplied explicitly; there is no default.
  The shipped catalog lists plain-doer as a compatible v1 line.
  A compatible entry declares input "task-v1" or "task-request-v1" and a launcher path
  relative to the catalog directory.`;
const outputInput =
  "  --output <dir>       New or empty directory for retained results.";
const inertHelp = "Help needs no credentials and starts no work.";

const commands = new Map<string, { summary: string; help: string }>([
  ["doctor", {
    summary: "Check live cfgpipe prerequisites without starting a doer.",
    help: `Usage: scb doctor

Check the isolated cfgpipe / plain-doer setup before spending worker time.
No arguments. Example: scb doctor
Only run in an authorized environment with trusted tools and grader.
The devcontainer terminal command supplies the catalog and isolated grader.
It uses Fabro for two registered, network-blocked Daytona environments:
plain-doer and scb-grader. Doctor itself starts a billable script-only
grading worker, installs offline tools at startup and checks its removal.
No separate Daytona credential or model call is required.
For deployment requirements see software/scb-problem/fabro-grade/deployment.md.

For other deployments set SCBENCH_PROBLEMS_PATH as in scb problems --help, SCB_RUN_MODE=isolated
and SCB_ISOLATED_GRADER to the absolute trusted executable in scb run --help.
Supply the pinned Fabro client and configured server on the launcher's PATH
with a fresh HOME. From the repository root see:
  software/available-assembly-lines/plain-doer/launch --help
Use a writable TMPDIR
outside Git worktrees (default: system temporary directory).

Reads the pinned plan, checks Fabro version and workflow preflight, and
runs one real isolated grade and score of a temporary synthetic Python
non-solution at checkpoint 1. Its known AST-Grep finding must be detected.
The grader can consume resources even if
other checks fail. No doer or model call. Temporary probes are removed.
Prints each result and follow-up checks. Does not certify isolation,
billing controls, remote registration, credentials or later checkpoints.

${inertHelp}
Exit status: 0 for help or all probes passing, 1 for setup or probe
failure, 2 for unexpected arguments.`,
  }],
  ["problems", {
    summary: "List supported problems and checkpoint counts.",
    help: `Usage: scb problems

List supported problems and checkpoint counts from the local SCB catalog.
No arguments are required. Listing prints to stdout and does not launch workers
or graders. Git must be available locally.
Set SCBENCH_PROBLEMS_PATH to a local Git repository (checkout or bare) for
gabeorlanski/scb-problems containing revision ${catalogRevision}.
Listing reads pinned Git objects, not working-tree files, and never fetches.

The output is one problem ID and checkpoint count per line, separated by a tab.
If some pinned configs cannot be read because a subtree or blob is missing,
the available counts are listed and stderr reports how many configs were omitted.

Example:
  scb problems

${inertHelp}
Exit status: 0 for help or a completed listing, 1 if the catalog cannot be
read or no configs are available, 2 for an invalid invocation.`,
  }],
  ["implement", {
    summary: "Produce one implementation with a selected assembly line.",
    help: `Usage: scb implement --problem <id> --checkpoint <n> --assembly-line <id> --source <dir> --output <dir>

Produce one implementation for the selected checkpoint. This starts one private
attempt through the selected line's catalog-listed launcher, without grading or
advancing checkpoints. To use plain-doer, supply its installed launcher and
dependencies in an authorized, pre-isolated environment. The line owns its
execution configuration. Set SCBENCH_PROBLEMS_PATH to the pinned
local Git catalog (see scb problems --help), including the current statement
and declared assets. This command uses Python entry-file stems in the catalog.
The launcher receives only the attempt directory argument, with a fresh HOME
and TMPDIR and the absolute entries from PATH; caller credentials are not passed.
SCB_IMPLEMENT_TIMEOUT_MS sets the controller deadline in milliseconds
(1–3600000, default 300000). At the deadline the controller signals the
immediate launcher and waits at most one additional second for its exit.
A deadline always exits 1 without publishing source. After confirmed exit,
a valid matching line report is retained separately from any launcher signal,
deadline or exit status that contradicts a reported completion.
Enforce containment and cleanup of descendants and remote workers in the outer
environment; launcher exit does not certify disposal. If launcher exit cannot
be confirmed, the controller retains the index and launcher logs without
collecting the attempt tree.

Required inputs (no defaults):
${problemInput}
${checkpointInput}
${lineInput}
  --source <dir>       Readable starting source directory, which may be empty.
${outputInput}

${lineChoices}

The source is not changed. Supply a new or empty output outside the source.
Source trees support regular files, directories and relative symbolic links to
files or directories within the same tree. Link targets are not copied through
the aliases. Absolute, escaping, cyclic, dangling and other unsafe links are
rejected. On completion, find the implementation under
<output>/source/. The controller publishes it
only when both the snapshot and the matching attempt evidence are usable.
The common attempt record must identify the outcome, source, exact inputs,
configuration and linked native evidence, and explicitly mark unknown
timing, model, billing and token observations with null.
For launched attempts, follow <output>/implementation.json to the retained
request, result and evidence. On failure any usable snapshot is attempt
evidence, not <output>/source/. A reported line stop remains visible even if
its snapshot or evidence cannot be used. Inaccessible attempt entries are
listed as omissions in the index; other readable evidence can still be retained.
Without a valid matching launcher result, only the controller failure is reported.

Example:
  scb implement --problem eve_jump_planner --checkpoint 1 --assembly-line plain-doer --source ./empty --output ./cp1

${inertHelp}
Exit status: 0 for help or completed implementation, 1 if validation cannot
complete, the launcher is unavailable, or implementation stops without
completion. Invalid input, including an unsupported or incompatible line ID,
exits 2.`,
  }],
  ["evaluate", {
    summary: "Grade supplied source against one checkpoint.",
    help: `Usage: scb evaluate --problem <id> --checkpoint <n> --source <dir> --output <dir>

Grade supplied source against one checkpoint using the pinned SCB evaluator
and scorer. This runs submission code but does not launch a doer, require
implementation history or advance to later checkpoints.

Required inputs (no defaults):
${problemInput}
${checkpointInput}
  --source <dir>       Readable directory of files to grade; any origin is allowed.
${outputInput}

Supply a stable tree of directories and regular files. An empty tree is
allowed; links inside the tree and special files cannot be snapshotted.
Output must not overlap the source.

The devcontainer scb command starts a billable Daytona grader via Fabro;
see scb doctor --help. It does not run submissions on the controller.
For direct use within a provisioned grading sandbox:
Only grade trusted submissions in a pre-isolated, offline, disposable non-root
grader without credentials and with operator-enforced limits. Set
SCB_OFFLINE_GRADER=1 to acknowledge that setup; this does not create isolation.
Set SCB_ROOT to the read-only SprocketLab/slop-code-bench checkout at
de70a479acce7b565d2d0c772f48d7c881c15510 with .venv/bin/slop-code installed.
Set SCBENCH_PROBLEMS_PATH to the read-only gabeorlanski/scb-problems checkout
at ${catalogRevision}. Use scb problems to discover available targets;
grading needs the actual pinned checkout, not just its Git objects.
Provide Git, uvx and the offline Python runtime on PATH. Set UV_CACHE_DIR
to the preloaded cache if needed. Set SCB_REAL_UV and SCB_WRITE_GUARD to
the absolute executable paths provided by the offline grader. The write
guard allows writes in private scratch and, for submission runs, existing
numbered pytest directories identified by the evaluator's arguments or
working directory. It grants neither their parent nor shared /tmp.
The Fabro grader sets SCB_PRIVATE_TMP=1 inside its private filesystem:
each submission command gets fresh /tmp storage and a private parent for
its active test directories. The evaluator keeps their contents and
can read new sibling output directories named from a test directory
plus a dot, dash or underscore and a suffix of ASCII letters, dots,
dashes or underscores. No "current" ending or existing name. Use
UTF-8 names and regular files and directories only, no links. Other
sibling output stops grading. Do not rely on siblings persisting or
disappearing: commands with selected directories get a fresh parent;
those without a selection may still read earlier output.
It is not a general sandbox. Use the guard from the same revision as this CLI.
TMPDIR must be writable and outside --source and --output.
Provide scb-check 0.1.3 in SCB_CHECK_VENV (default: SCB_ROOT/.venv).
The command does not fetch tools or dependencies.

The source is not changed. Measurements and grading evidence are retained
under <output>. On completion the command prints that location. The retained
source/ contains the graded files; submission.json identifies the requested
target. evaluation.json and report.json are native SCB outputs, quality.json
is the raw scorer report, and tools.json identifies the tools used.
The lab checks collection identity separately from all reported test outcomes.
Unexplained differences stop grading; they are not failed tests.
Provide sg and ast-grep in the scorer environment bin directory. Scorer
diagnostics in quality.stderr.log or incomplete metrics stop the grade.
Logs and
uv-guard.jsonl record execution. An operational failure may leave partial
evidence; those files do not imply a completed grade. A guard rejection
keeps available native reports under diagnostics/ instead of publishing a
verdict. Fabro returns failed grading evidence under incomplete/ when it
can collect the package and confirm worker removal.

Example:
  scb evaluate --problem eve_jump_planner --checkpoint 1 --source ./cp1/source --output ./grade1

That example assumes ./cp1/source already exists. No previous implementation
is needed: in a configured offline grader, create an empty source in a fresh
writable working directory with mkdir ./empty.

Example with empty source:
  scb evaluate --problem eve_jump_planner --checkpoint 1 --source ./empty --output ./grade1

${inertHelp} This also applies when --help is appended to an example.
Exit status: 0 for help or completed evaluation and scoring, even if every
test fails; 1 if the grading environment is unavailable or grading cannot
complete; 2 for an invalid invocation or input.`,
  }],
  ["run", {
    summary: "Conduct a whole experiment for one problem with one assembly line.",
    help: `Usage: scb run --problem <id> --assembly-line <id> --output <dir>

Conduct a whole experiment for one problem. Select exactly one assembly line;
checkpoint selections and ranges are not accepted. An offline run starts with
empty source, processes checkpoints in pinned catalog order and waits for a
complete matching evaluation before continuing. Only the evaluated source
carries forward, even after zero passes. Offline refers to grading:
the shipped plain-doer launcher can start a remote worker and consume credits.
Use only in an authorized environment with implementation and cleanup controls.
For a fixture-only run, install the trusted substitute in a scratch copy first.

Required inputs (no defaults):
${problemInput}
${lineInput}
${outputInput}

${lineChoices}

For live cfgpipe with plain-doer, first run scb doctor (see scb doctor --help).
Devcontainer example (use a private directory outside the checkout):
  scb run --problem cfgpipe --assembly-line plain-doer --output ./trial
  scb analyze --run ./trial --output ./analysis

The devcontainer scb command selects isolated mode. Each implementation and
grade is a separate billable Daytona run through Fabro. Graders install
verified offline dependencies at startup. Source and result transfers are
limited to 96 MiB each including base64 and JSON overhead. For each new
terminal run, the lab dumps private Fabro records under ~/.factory-traces/scb/
and requests non-forced Fabro removal, including provider cleanup. See
fabro-release.json in the attempt evidence and grader directories. A missing
receipt is not proof of cleanup. Reconcile worker status before retrying.

Isolated whole-problem experiments (shipped Fabro deployment):
Set environment variables before run. Use positive whole decimal seconds,
without leading zeros. The controller prints and saves defaults, overrides and
effective values in problem-run.json before dispatch. Example after authorization:
  SCB_RUN_TARGET_SECONDS=3600 SCB_RUN_LIMIT_SECONDS=14400 SCB_DOER_LIMIT_SECONDS=7200 SCB_GRADE_LIMIT_SECONDS=1800 scb run --problem cfgpipe --assembly-line plain-doer --output ./trial

Optional elapsed-time targets (unset; 1–2000000):
  SCB_RUN_TARGET_SECONDS, SCB_IMPLEMENTATION_TARGET_SECONDS,
  SCB_GRADING_TARGET_SECONDS. Stage targets measure elapsed controller time
  per checkpoint including startup and release. Positive deviationMs means
  over target. Missing a target never stops or shortens work or changes a grade.
Hard limits in seconds (default; allowed range):
  SCB_DOER_LIMIT_SECONDS       doer node per checkpoint (300; 1–86400)
  SCB_GRADE_LIMIT_SECONDS      evaluation and scoring together (420; 1–86400)
  SCB_DOER_OVERHEAD_SECONDS    launcher allowance (900; 900–3600)
  SCB_GRADE_OVERHEAD_SECONDS   grader allowance (600; 600–3600)
  SCB_RUN_LIMIT_SECONDS        whole problem (86400; 1–2000000)
The launcher deadline adds its overhead including upload (150), post-upload
margin (300), evidence and disposal. Reserve another 120 for direct reaping.
Grader overhead covers startup, upload (315), installation and collection (30);
reserve another 120 for release and 30 for archival. Fixed inner safeguards
remain in force. When the remaining run time cannot fit a full stage, shorten
its execution window to the whole seconds left after allowances, or stop
if none remain. The same limits apply to diagnostic grades. An interrupted
stage has no final elapsed time. Reconcile it before any new dispatch.
No setting grants authorization. Independently verify provider lifetime,
concurrency, billing, credentials, isolation, storage and cleanup access.
Controller limits cannot guarantee worker removal or cap provider spending.

For a controller outside the grading sandbox, set SCB_RUN_MODE=isolated,
SCBENCH_PROBLEMS_PATH as in scb problems --help, and SCB_ISOLATED_GRADER to
an absolute trusted executable. It receives the scb evaluate arguments
(starting with evaluate) with absolute source and output paths. It must
run the pinned evaluator in a separate protected offline environment,
retain its outputs, and confirm worker cleanup before exiting 0. A failure
or timeout stops the run. Use only trusted launchers honoring
PLAIN_DOER_EXECUTION_SECONDS and graders honoring SCB_GRADE_LIMIT_SECONDS
and SCB_GRADE_OVERHEAD_SECONDS for the windows assigned by the controller.
Reserve grader exits 70–75 for confirmed deadlines only: installation,
transfer, evaluation and scoring, workflow wait, collection, startup (in order).
These are operational stops; inspect retained evidence and verify release.
If the launcher reports failure or timeout with usable source, this mode
grades it once for diagnosis and stops. The index keeps the original stop
reason and records any later error in the checkpoint's secondaryFailure.
After interruption follow each result's evidence directory to measurement.json.
The originalStatement path is relative to that directory. Each grader attempt
records the submittedSource path relative to the run, the line attempt ID and
the submitted tree digest. It is not an archive checksum or proof of release.
If the line did not return, attempts/<id>/attempt.json can identify the staged
inputs while leaving the outcome and usage null. The supplied/ copy of the
inputs is separate from the launcher's input/ tree. Check the attempt directory
for partial logs. Never select an unindexed result or infer a grade from files.
Set SCB_FACTORY_REVISION to the tested Git SHA for the index. Use a launcher
with v1 attempt evidence. The controller does not provide isolation itself.

For pinned offline grading with a trusted, controlled launcher, follow the
grader prerequisites in scb evaluate --help, set SCB_OFFLINE_GRADER=1 and
leave SCB_RUN_MODE unset. The controller calls the same pinned evaluator and
scorer as scb evaluate for each returned snapshot. Use only trusted regular
files and directories for this mode. Each started grade can retain evidence
under <output>/<checkpoint>/grader/; the index identifies completed grades.
SCB_OFFLINE_EVALUATOR is not used in this mode.

The separate controlled fixture mode does not use SCB grading. It requires
an authorized isolated offline environment. Set SCBENCH_PROBLEMS_PATH to
the local pinned Git repository described by
scb problems --help; use scb problems to discover IDs. Set
SCB_OFFLINE_EVALUATOR to the absolute path of a separate trusted fixture
executable and explicitly set SCB_RUN_MODE=controlled-offline. Configuration
does not sandbox or authorize either executable. Without any offline
setup enabled, the command validates inputs but launches nothing.

The launcher receives a fresh private attempt directory as its only argument
and working directory. Read request.json: version 1, attemptId, requirements
(current statement), assets and startingFiles. The three paths are relative
to the attempt directory. Before returning, write result.json with version 1,
the same attemptId, status "completed", reason null, and relative snapshot
and evidence directory paths. Completion also requires exit 0. For a reported
failure use status "failed" or "timed_out", a nonempty reason, an evidence
directory, and a snapshot path or null. Result paths name directories below
the attempt directory. They may include "." or ".." components (for example,
"output/staging/../source/") or relative symlinks. The runner follows links
before resolving subsequent components. Every traversed directory must exist,
be searchable and stay within the attempt directory. Absolute symlinks and
paths that leave the attempt directory are rejected. The controlled run stops
on failure.

In controlled fixture mode, the evaluator receives a separate directory as its only argument and working
directory. Read submission.json: version 1, catalogRevision, problem, checkpoint
and snapshot ("source/", relative to that directory). Leave the staged source
unchanged. To complete, exit 0 and write evaluation.json with version 1,
evidenceKind "controlled-offline", status "complete", matching catalogRevision,
problem and checkpoint, and integer counts with 0 <= passed <= total and
total > 0. These counts are fixture data, not SCB grades.
The catalog launcher has a 600-second controller deadline in pinned offline
mode. In controlled fixture mode the launcher and evaluator each have a
15-second controller timeout. On a launcher deadline the controller requests
a forced stop of the direct process and waits at most 120 additional seconds
for it to be reaped. That wait does not extend implementation time and does
not verify cleanup of other processes or external work.

A matching line-reported timeout is distinct from a controller deadline or an
unusable launcher result. When the controller cannot accept a result, the
index records the reason and leaves the line outcome unavailable. Partial
attempt files are left in place; rejected results and snapshots are not used.
The run stops without retry or progression. Reconcile the retained run and
attempt before dispatching again if the line outcome is unknown. An existing
retained output cannot be reused to redispatch.

Pinned grading uses the offline grader's operator-enforced limits. Fixture source
handoffs preserve regular files, directories, relative symlinks resolved
within the snapshot, and hard-link groups wholly inside it. Absolute,
escaping, dangling or cyclic links, external hard links, and special files
stop the run before evaluation.

Find the retained experiment index at <output>/problem-run.json. Follow it
to the selected evaluation and use scb analyze --help for offline reconstruction.
An interrupted run can retain partial evidence.

The bundled executables below exchange files for the Eve example without
solving anything or grading. Use an authorized offline environment and a
writable scratch copy of this repository with Bun, Node 26, Git and the CLI's
yaml dependency available. From the scratch repository root:

Fixture setup (replaces only the scratch assembly-line catalog):
  set -eu
  fixture_source=software/scb-problem/cli/acceptance/fixtures
  fixture_dir=software/available-assembly-lines/ac3-fixtures
  mkdir -p "$fixture_dir"
  install_fixture() {
    { printf '#!%s\\n' "$(node -p 'process.execPath')"; cat "$fixture_source/$1"; } > "$fixture_dir/$2"
    chmod 700 "$fixture_dir/$2"
  }
  install_fixture ac-3-line.cjs plain-doer.cjs
  install_fixture ac-3-evaluator.cjs evaluate.cjs
  : > "$fixture_dir/events"
  : > "$fixture_dir/stop"
  printf '%s\\n' '{"plain-doer":{"input":"task-request-v1","launcher":"ac3-fixtures/plain-doer.cjs"}}' > software/available-assembly-lines/catalog.json

Replace the catalog path below with an existing pinned local Git repository
containing the Eve config, statements and four declared assets. Then set:

  export SCBENCH_PROBLEMS_PATH=/absolute/path/to/scb-problems
  export SCB_OFFLINE_EVALUATOR="$PWD/software/available-assembly-lines/ac3-fixtures/evaluate.cjs"
  export SCB_RUN_MODE=controlled-offline
  export PATH="$PWD/software/scb-problem:$PATH"

Example:
  scb run --problem eve_jump_planner --assembly-line plain-doer --output ./trial

Use a fresh fixture setup and a new or empty output directory for another run.

${inertHelp}
Exit status: 0 for help or a completed offline run, even with zero passes;
1 if validation could not complete, execution is unavailable or the run stopped;
2 for invalid input.`,
  }],
  ["analyze", {
    summary: "Reconstruct a report from a retained experiment.",
    help: analyzeHelp,
  }],
]);

const topHelp = `SlopCodeBench laboratory

Usage: scb --help
       scb <command> --help
       scb problems

Commands:
${Array.from(commands, ([name, { summary }]) => `  ${name.padEnd(10)} ${summary}`).join("\n")}

Example: scb implement --help
Implement and run can start remote work through the catalog launcher.
Evaluate and run require a provisioned offline grader for SCB grades.
Run also supports a controlled fixture mode. Analyze reads retained evidence.
See command help for prerequisites.
${inertHelp}
Exit status: 0 for help or completed work, including a grade with failing tests;
1 for an unavailable or failed operation, 2 for an invalid invocation or input.`;

type Reply = { code: 0 | 1 | 2; text: string };

type Invocation =
  | Reply
  | { operation: "doctor" }
  | { operation: "listProblems" }
  | { operation: "preflight"; request: Exclude<WorkRequest, { command: "evaluate" }> }
  | { operation: "evaluate"; request: Extract<WorkRequest, { command: "evaluate" }> }
  | { operation: "analyze"; args: readonly string[] };

export function describeInvocation(args: readonly string[]): Invocation {
  const [name, ...rest] = args;
  if (name === "--help" && rest.length === 0) {
    return { code: 0, text: topHelp };
  }
  if (name === undefined) {
    return { code: 2, text: "A command is required. See scb --help." };
  }
  const command = commands.get(name);
  if (command === undefined) {
    return { code: 2, text: `Unknown command: ${name}. See scb --help.` };
  }
  if (rest.includes("--help")) {
    return { code: 0, text: command.help };
  }
  if (name === "doctor") {
    return rest.length === 0
      ? { operation: "doctor" }
      : { code: 2, text: "scb doctor takes no arguments. See scb doctor --help." };
  }
  if (name === "problems") {
    return rest.length === 0
      ? { operation: "listProblems" }
      : { code: 2, text: "scb problems takes no arguments. See scb problems --help." };
  }
  if (name === "implement" || name === "evaluate" || name === "run") {
    const parsed = parseWorkRequest(name, rest);
    if (!parsed.ok) return { code: 2, text: `scb ${name}: ${parsed.reason} See scb ${name} --help.` };
    return parsed.request.command === "evaluate"
      ? { operation: "evaluate", request: parsed.request }
      : { operation: "preflight", request: parsed.request };
  }
  if (name === "analyze") {
    return { operation: "analyze", args: rest };
  }
  return {
    code: 1,
    text: `scb ${name} is not available in this build. See scb ${name} --help.`,
  };
}

function listLocalCatalog(): Reply {
  try {
    const { problems, unavailable } = listProblems(process.env.SCBENCH_PROBLEMS_PATH);
    if (unavailable > 0) {
      process.stderr.write(`scb problems: omitted ${unavailable} problem config(s) unavailable in the local catalog.\n`);
    }
    return { code: 0, text: problems.map(({ id, checkpointCount }) => `${id}\t${checkpointCount}`).join("\n") };
  } catch (error) {
    return { code: 1, text: `scb problems: ${error instanceof Error ? error.message : String(error)} See scb problems --help.` };
  }
}

async function performWork(request: WorkRequest): Promise<Reply> {
  const command = `scb ${request.command}`;
  let validation: ReturnType<typeof validateRequest>;
  try {
    validation = validateRequest(request);
  } catch (error) {
    return {
      code: 1,
      text: `${command}: Cannot validate request for --problem ${JSON.stringify(request.problem)}: ${
        error instanceof Error ? error.message : String(error)} See ${command} --help.`,
    };
  }
  if (validation.status === "invalid") {
    return { code: 2, text: `${command}: ${validation.reason} See ${command} --help.` };
  }
  if (validation.status === "implement") {
    const { request: implementation, launcher } = validation;
    try {
      const { implementCheckpoint }: typeof import("./implement.ts") = require("./implement.ts");
      return await implementCheckpoint(implementation, executableLauncher(launcher));
    } catch (error) {
      return { code: 1, text: `${command}: ${implementation.problem}/checkpoint_${implementation.checkpoint}: ${
        error instanceof Error ? error.message : String(error)} See ${command} --help.` };
    }
  }
  if (request.command === "evaluate") {
    const { evaluate }: typeof import("./evaluate.ts") = require("./evaluate.ts");
    if (process.env.SCB_RUN_MODE === "isolated" && process.env.SCB_FABRO_DISPOSE === "1") {
      const { invokeGrader }: typeof import("./isolated-grade.ts") = require("./isolated-grade.ts");
      const { isolatedGrader }: typeof import("./run.ts") = require("./run.ts");
      const { sourceDigest }: typeof import("./source-tree.ts") = require("./source-tree.ts");
      return evaluate(request, target => {
        const executable = isolatedGrader();
        const submitted = sourceDigest(target.source);
        invokeGrader(executable, target, process.cwd());
        if (submitted !== sourceDigest(target.output + "/source")) throw new Error("Graded source mismatch");
      });
    }
    return evaluate(request);
  }
  return { code: 1, text: `${command}: request validated, but execution is not available in this build. See ${command} --help.` };
}

export function dispatchInvocation(args: readonly string[]): Reply | Promise<Reply> {
  const invocation = describeInvocation(args);
  if (!("operation" in invocation)) return invocation;
  switch (invocation.operation) {
    case "doctor": {
      const { doctor }: typeof import("./doctor.ts") = require("./doctor.ts");
      return doctor();
    }
    case "listProblems":
      return listLocalCatalog();
    case "preflight": {
      const { request } = invocation;
      if (request.command === "run") {
        const mode = process.env.SCB_RUN_MODE;
        if (mode === "isolated" || mode === "controlled-offline" || (mode === undefined && process.env.SCB_OFFLINE_GRADER === "1")) {
          const { runOffline }: typeof import("./run.ts") = require("./run.ts");
          return runOffline(request, mode === "controlled-offline" ? "fixture" : mode ?? "pinned");
        }
      }
      return performWork(request);
    }
    case "evaluate":
      return performWork(invocation.request);
    case "analyze": {
      const { analyze }: typeof import("../../scb-analysis/analyze.ts") = require("../../scb-analysis/analyze.ts");
      return analyze(invocation.args);
    }
  }
}

export async function main(args: readonly string[]): Promise<void> {
  const { code, text } = await dispatchInvocation(args);
  const stream = code === 0 ? process.stdout : process.stderr;
  stream.write(text.endsWith("\n") ? text : `${text}\n`);
  process.exitCode = code;
}
