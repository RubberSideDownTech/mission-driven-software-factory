const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const { execFileSync, spawnSync } = require("node:child_process");
const {
  cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync,
  realpathSync, rmSync, symlinkSync, writeFileSync,
} = require("node:fs");
const { tmpdir } = require("node:os");
const { delimiter, join, resolve } = require("node:path");
const { After, Given, When, Then } = require("@cucumber/cucumber");

const launcher = resolve(__dirname, "../../scb");
const catalogPack = require("../../fixtures/catalog-pack.cjs");
const syntheticSubmission = require("../../fixtures/synthetic-submission.cjs");
const pin = "9cd9ca3a51c3d3e2a99d2488a25baf73a2204451";
const { sha256: archiveDigest } = require("../../fixtures/submission-pin.json");

function shellWord(value) {
  return `'${value.replaceAll("'", "'\\''")}'`;
}

function observeEvaluatorStarts(world) {
  const genuineRoot = realpathSync(world.ac2Env.SCB_ROOT);
  const checkout = join(world.ac2Workspace, "observed-scb");
  cpSync(genuineRoot, checkout, {
    recursive: true,
    verbatimSymlinks: true,
    filter: (path) => path !== join(genuineRoot, ".venv"),
  });
  const localBin = join(checkout, ".venv/bin");
  mkdirSync(localBin, { recursive: true });
  world.ac2Starts = join(world.ac2Workspace, "evaluator-starts");
  writeFileSync(world.ac2Starts, "");
  writeFileSync(join(localBin, "slop-code"), `#!/bin/sh
set -eu
printf '%s\\n' "$*" >> ${shellWord(world.ac2Starts)}
cd ${shellWord(genuineRoot)}
${shellWord(join(genuineRoot, ".venv/bin/slop-code"))} "$@"
if test -f "$TMPDIR/uv-private/tmp/ac2-executions"; then
  cp "$TMPDIR/uv-private/tmp/ac2-executions" ${shellWord(join(world.ac2Workspace, "executions"))}
fi
`, { mode: 0o755 });
  world.ac2Env.SCB_CHECK_VENV ??= join(genuineRoot, ".venv");
  world.ac2Env.SCB_ROOT = checkout;
}

function prepare(world, grade) {
  if (grade) {
    for (const key of ["SCB_ROOT", "SCBENCH_PROBLEMS_PATH", "SCB_REAL_UV", "SCB_WRITE_GUARD"]) {
      assert.ok(process.env[key], `The genuine offline grader requires ${key}`);
    }
    assert.equal(process.env.SCB_OFFLINE_GRADER, "1",
      "Run pinned-grader scenarios only inside the provisioned offline grader");
    assert.ok(process.getuid?.() > 0, "Use the isolated grader UID");
  }
  const work = world.ac2Workspace = mkdtempSync(join(tmpdir(), "scb-ac2-"));
  const bin = join(work, "bin");
  const home = join(work, "home");
  world.ac2Source = join(work, "cp1/source");
  world.ac2DoerMarker = join(work, "fabro-invoked");
  for (const dir of [bin, home, world.ac2Source]) mkdirSync(dir, { recursive: true });
  writeFileSync(join(bin, "fabro"), '#!/bin/sh\n: > "$(dirname "$0")/../fabro-invoked"\nexit 1\n',
    { mode: 0o755 });
  world.ac2Env = {
    HOME: home,
    TMPDIR: work,
    PATH: `${bin}${delimiter}${process.env.PATH ?? "/usr/bin:/bin"}`,
    BUN_RUNTIME_TRANSPILER_CACHE_PATH: "0",
    GIT_CONFIG_NOSYSTEM: "1",
    GIT_CONFIG_GLOBAL: "/dev/null",
  };
  if (grade) {
    for (const key of [
      "SCB_ROOT", "SCBENCH_PROBLEMS_PATH", "SCB_CHECK_VENV", "UV_CACHE_DIR", "SCB_REAL_UV", "SCB_WRITE_GUARD",
    ]) {
      if (process.env[key]) world.ac2Env[key] = resolve(process.env[key]);
    }
    world.ac2Env.SCB_OFFLINE_GRADER = "1";
    observeEvaluatorStarts(world);
  } else {
    const catalog = join(work, "catalog");
    const gitOptions = { env: world.ac2Env, timeout: 10_000 };
    execFileSync("git", ["init", "--bare", "--quiet", "--object-format=sha1", catalog], gitOptions);
    execFileSync("git", ["-C", catalog, "unpack-objects"], {
      ...gitOptions, input: catalogPack(),
    });
    world.ac2Env.SCBENCH_PROBLEMS_PATH = catalog;
  }
  world.ac2Requests = new Map();
}

function tree(root) {
  return readdirSync(root, { recursive: true }).sort().map((path) => {
    const full = join(root, path);
    const stat = lstatSync(full);
    if (stat.isDirectory()) return [path, "directory"];
    assert.ok(stat.isFile(), `Not a regular file: ${full}`);
    return [path, stat.mode & 0o777, readFileSync(full)];
  });
}

function json(root, path) {
  return JSON.parse(readFileSync(join(root, path), "utf8"));
}

Given("synthetic checkpoint-one files and a separate byte-for-byte copy in an offline grader", function () {
  prepare(this, true);
  const archive = syntheticSubmission();
  assert.equal(createHash("sha256").update(archive).digest("hex"), archiveDigest);
  execFileSync("tar", ["-xf", "-", "-C", this.ac2Source], { input: archive, env: this.ac2Env });
  assert.deepEqual(readdirSync(this.ac2Source).sort(), ["did_he_say_jump.py", "requirements.txt"]);
  assert.equal(readFileSync(join(this.ac2Source, "requirements.txt")).length, 0);
  cpSync(this.ac2Source, join(this.ac2Workspace, "other"), { recursive: true });
});

Given(/^independently authored files that produce no valid route (without a requirements file )?in an offline grader$/, function (withoutRequirements) {
  prepare(this, true);
  writeFileSync(join(this.ac2Source, "did_he_say_jump.py"), 'print("{}")\n');
  this.ac2WithoutRequirements = Boolean(withoutRequirements);
  if (!this.ac2WithoutRequirements) writeFileSync(join(this.ac2Source, "requirements.txt"), "");
});

Given("the offline write guard cannot start uv after preflight", function () {
  const failedScratch = join(this.ac2Workspace, "nonexistent-guard-scratch");
  const preflight = join(this.ac2Workspace, "guard-first-invocation");
  this.ac2GuardRejections = join(this.ac2Workspace, "guard-rejections");
  const wrapper = join(this.ac2Workspace, "deny-after-preflight");
  const realGuard = shellWord(this.ac2Env.SCB_WRITE_GUARD);
  writeFileSync(wrapper, `#!/bin/sh
set -eu
if [ ! -e ${shellWord(preflight)} ]; then
  : > ${shellWord(preflight)}
  exec ${realGuard} "$@"
fi
shift
status=0
${realGuard} ${shellWord(failedScratch)} "$@" || status=$?
printf '%s\\n' "$status" >> ${shellWord(this.ac2GuardRejections)}
exit "$status"
`, { mode: 0o755 });
  this.ac2Env.SCB_WRITE_GUARD = wrapper;
});

Given("link points to the staging directory under elsewhere with both grade directories empty", function () {
  const root = this.ac2Workspace;
  mkdirSync(join(root, "elsewhere/staging"), { recursive: true });
  mkdirSync(join(root, "elsewhere/grade"));
  mkdirSync(join(root, "grade"));
  symlinkSync("elsewhere/staging", join(root, "link"), "dir");
});

Then("only the grade directory under elsewhere receives the evaluation", function () {
  const intended = join(this.ac2Workspace, "elsewhere/grade");
  assert.equal(this.ac2Last.status, 0, this.ac2Last.stderr);
  assert.ok(this.ac2Last.stdout.includes(intended));
  assert.equal(json(intended, "evaluation.json").checkpoint_name, "checkpoint_1");
  assert.ok(json(intended, "quality.json"));
  assert.deepEqual(readdirSync(join(this.ac2Workspace, "grade")), []);
});

Given("a workspace without a configured grader", function () {
  prepare(this, false);
});

Given("{string} already contains evidence", function (output) {
  const dir = join(this.ac2Workspace, output);
  mkdirSync(dir);
  writeFileSync(join(dir, "prior.txt"), "keep this result\n");
});

After("@lab-ac-2", function () {
  if (this.ac2Workspace) rmSync(this.ac2Workspace, { recursive: true, force: true });
});

When("I request standalone grading with {string}", { timeout: 180_000 }, function (argumentsText) {
  const args = argumentsText.split(/\s+/);
  const output = args[args.indexOf("--output") + 1];
  const source = join(this.ac2Workspace, args[args.indexOf("--source") + 1]);
  const before = existsSync(source) ? tree(source) : null;
  const readStarts = () => this.ac2Starts ? readFileSync(this.ac2Starts, "utf8").trim().split("\n").filter(Boolean) : [];
  const startsBefore = readStarts().length;
  const result = spawnSync(launcher, ["evaluate", ...args], {
    cwd: this.ac2Workspace, env: this.ac2Env, encoding: "utf8",
    timeout: 175_000, killSignal: "SIGKILL",
  });
  assert.ifError(result.error);
  assert.equal(result.signal, null);
  this.ac2Requests.set(output, {
    result, source, before,
    checkpoint: args[args.indexOf("--checkpoint") + 1],
    starts: readStarts().slice(startsBefore),
  });
  this.ac2Last = result;
});

Then("{string} contains completed grading and scoring for checkpoint {int} with {int} collected tests",
  { timeout: 60_000 }, function (output, checkpoint, collected) {
    const dir = join(this.ac2Workspace, output);
    const { result, source } = this.ac2Requests.get(output);
    const diagnostics = ["evaluation.stderr.log", "quality.stderr.log"]
      .filter((name) => existsSync(join(dir, name)))
      .map((name) => readFileSync(join(dir, name), "utf8"));
    assert.equal(result.status, 0, [result.stderr, ...diagnostics].join("\n"));
    assert.ok(result.stdout.includes(dir), "The CLI must point to the evidence");
    assert.deepEqual(json(dir, "submission.json"), {
      version: 1, catalogRevision: pin, problem: "eve_jump_planner",
      checkpoint: `checkpoint_${checkpoint}`, snapshot: "source/",
    });
    const verdict = this.ac2LastVerdict = json(dir, "evaluation.json");
    assert.equal(verdict.problem_name, "eve_jump_planner");
    assert.equal(verdict.checkpoint_name, `checkpoint_${checkpoint}`);
    assert.equal(verdict.infrastructure_failure, false);
    assert.equal(verdict.pytest_collected, collected);
    assert.match(verdict.test_collection_hash, /^[a-f0-9]{64}$/);
    assert.ok(Object.keys(verdict.tests).length > 0);
    assert.ok(json(dir, "report.json"));
    const quality = json(dir, "quality.json");
    assert.ok(quality && !Array.isArray(quality) && Object.keys(quality).length > 0);

    const replay = mkdtempSync(join(this.ac2Workspace, "score-replay-"));
    const replaySource = join(replay, "scorer-source");
    const replayHome = join(replay, "home");
    mkdirSync(replayHome);
    cpSync(source, replaySource, { recursive: true });
    const scorer = join(this.ac2Env.SCB_CHECK_VENV, "bin/scb-check");
    const expectedQuality = JSON.parse(execFileSync(scorer, [
      "check", "--report", "--include-all", replaySource,
    ], {
      cwd: replay,
      encoding: "utf8",
      timeout: 55_000,
      killSignal: "SIGKILL",
      maxBuffer: 32 * 1024 * 1024,
      env: {
        HOME: replayHome,
        TMPDIR: replay,
        PATH: join(this.ac2Env.SCB_CHECK_VENV, "bin") + ":" + this.ac2Env.PATH,
        SCBENCH_PROBLEMS_PATH: this.ac2Env.SCBENCH_PROBLEMS_PATH,
        GIT_CONFIG_NOSYSTEM: "1",
        GIT_CONFIG_GLOBAL: "/dev/null",
        GIT_OPTIONAL_LOCKS: "0",
        UV_OFFLINE: "1",
        UV_PYTHON_DOWNLOADS: "never",
        PIP_NO_INDEX: "1",
        ...(this.ac2Env.UV_CACHE_DIR ? { UV_CACHE_DIR: this.ac2Env.UV_CACHE_DIR } : {}),
      },
    }));
    assert.deepEqual(quality, expectedQuality, `${output}: retained quality must match scoring the supplied files`);
  });

Then("the two checkpoint-one verdicts describe the same tests and outcomes", function () {
  const first = json(join(this.ac2Workspace, "grade1"), "evaluation.json");
  const repeat = json(join(this.ac2Workspace, "repeat"), "evaluation.json");
  assert.equal(Object.values(first.pass_counts).reduce((sum, n) => sum + n, 0), 0);
  for (const field of ["test_collection_hash", "tests", "pass_counts", "total_counts"]) {
    assert.deepEqual(first[field], repeat[field], field);
  }
});

Then("each request starts only its requested checkpoint in the pinned evaluator", function () {
  for (const [output, { checkpoint, starts }] of this.ac2Requests) {
    assert.equal(starts.length, 1, `Native evaluator starts for ${output}: ${starts.join("; ")}`);
    assert.match(starts[0], new RegExp(`^eval-snapshot .* -p eve_jump_planner -c ${checkpoint} -e `));
  }
});

function guardEvents(world, output) {
  return readFileSync(join(world.ac2Workspace, output, "uv-guard.jsonl"), "utf8")
    .trim().split("\n").filter(Boolean).map((line) => JSON.parse(line));
}

Then("the grading setup and submission runs pass the offline write guard checks", function () {
  for (const [output, { checkpoint }] of this.ac2Requests) {
    const events = guardEvents(this, output);
    const starts = events.filter((event) => event.event === "start");
    const checks = events.filter((event) => event.event === "checked");
    assert.deepEqual(checks.map((event) => event.id).sort(), starts.map((event) => event.id).sort());
    const count = (phase) => starts.filter((event) => event.phase === phase).length;
    assert.ok(count("setup") > 0);
    const setup = starts.filter((event) => event.phase === "setup");
    for (const start of setup) {
      const check = checks.find((event) => event.id === start.id);
      const absentRequirements = this.ac2WithoutRequirements && start.args[0] === "add";
      const existingProject = this.ac2Project && start.args[0] === "init";
      const reason = existingProject ? "existing-project" : absentRequirements ? "missing-optional-requirements" : undefined;
      assert.equal(check.status, reason ? 2 : 0);
      assert.equal(check.setupException, reason);
    }
    assert.ok(count("submission") > 0);
    assert.equal(count("metrics"), 2);
    for (const event of events.filter(e => e.event === "environment")) assert.equal(event.status, 0);
    if (checkpoint === "1") assert.equal(count("submission"), 11);
  }
});

Then("the native setup warning and guarded exit for the absent requirements file are retained", function () {
  const dir = join(this.ac2Workspace, "grade1");
  const events = guardEvents(this, "./grade1");
  const setup = events.filter((event) => event.event === "start" && event.phase === "setup");
  const requirementsAdds = setup.filter((event) => event.args[0] === "add");
  assert.ok(setup.some((event) => event.args[0] === "init"));
  assert.ok(requirementsAdds.length > 0);
  assert.equal(events.filter((event) => event.setupException === "missing-optional-requirements").length,
    requirementsAdds.length);
  for (const start of requirementsAdds) {
    assert.deepEqual(start.args, ["add", "-r", "requirements.txt"]);
    assert.deepEqual(events.find((event) => event.event === "checked" && event.id === start.id), {
      id: start.id, event: "checked", status: 2, setupException: "missing-optional-requirements",
    });
  }
  const log = ["evaluation.stdout.log", "evaluation.stderr.log"]
    .map((name) => readFileSync(join(dir, name), "utf8")).join("\n");
  assert.match(log, /Setup command failed/);
  assert.ok(log.includes("uv add -r requirements.txt"));
  assert.ok(log.includes("error: File not found: `requirements.txt`"));
  for (const source of [this.ac2Source, join(dir, "source")]) {
    assert.throws(() => lstatSync(join(source, "requirements.txt")), { code: "ENOENT" });
  }
});

Then("standalone grading reports a write guard failure rather than a grade", function () {
  const { result, starts } = this.ac2Requests.get("./grade1");
  assert.equal(starts.length, 1, "Preflight must succeed and the real evaluator must start");
  assert.equal(result.status, 1, result.stderr);
  assert.match(result.stderr, /did not complete guarded uv execution/);
  const dir = join(this.ac2Workspace, "grade1");
  const events = guardEvents(this, "./grade1");
  const guardStarts = events.filter((event) => event.event === "start");
  assert.ok(guardStarts.some((event) => event.phase === "setup"));
  assert.ok(events.every((event) => event.event !== "checked"));
  const rejections = readFileSync(this.ac2GuardRejections, "utf8").trim().split("\n");
  assert.deepEqual(rejections, guardStarts.map(() => "125"), "Native guard cannot open its scratch directory");
  assert.equal(existsSync(join(dir, "evaluation.json")), false);
  assert.equal(existsSync(join(dir, "quality.json")), false);
});

Then("its verdict reports zero passing tests", function () {
  const verdict = this.ac2LastVerdict;
  assert.equal(verdict.pytest_exit_code, 1);
  assert.equal(Object.values(verdict.pass_counts).reduce((sum, n) => sum + n, 0), 0);
  assert.ok(Object.values(verdict.total_counts).some((n) => n > 0));
});

Then("each output identifies the selected target and retains the supplied files unchanged", function () {
  for (const [output, { source, before }] of this.ac2Requests) {
    assert.ok(before);
    assert.deepEqual(tree(source), before);
    assert.deepEqual(tree(join(this.ac2Workspace, output, "source")), before);
  }
});

Then("no doer was launched", function () {
  assert.equal(existsSync(this.ac2DoerMarker), false);
});

Then("standalone grading rejects {string} without creating {string}", function (input, output) {
  assert.equal(this.ac2Last.status, 2, this.ac2Last.stderr);
  assert.ok(this.ac2Last.stderr.includes(input), this.ac2Last.stderr);
  assert.equal(existsSync(join(this.ac2Workspace, output)), false);
});

Then("standalone grading rejects the output and leaves the existing evidence intact", function () {
  assert.equal(this.ac2Last.status, 2, this.ac2Last.stderr);
  assert.match(this.ac2Last.stderr, /--output must be new or empty/);
  const dir = join(this.ac2Workspace, "grade1");
  assert.deepEqual(readdirSync(dir), ["prior.txt"]);
  assert.equal(readFileSync(join(dir, "prior.txt"), "utf8"), "keep this result\n");
});

Then("standalone grading reports a missing offline environment without producing a grade", function () {
  assert.equal(this.ac2Last.status, 1, this.ac2Last.stderr);
  assert.match(this.ac2Last.stderr, /pre-isolated offline non-root grader/);
  assert.equal(existsSync(join(this.ac2Workspace, "grade1")), false);
});

Given("the submission is already a Python project", function () {
  this.ac2Project = true;
  writeFileSync(join(this.ac2Source, "did_he_say_jump.py"), `import os
print("{}")
with open(os.path.join(os.environ["TMPDIR"], "ac2-executions"), "a") as log:
    print("ran", file=log)
`);
  writeFileSync(join(this.ac2Source, "pyproject.toml"), '[project]\nname = "example"\nversion = "1.0"\n');
});

Given("the requirements file requests a dependency unavailable offline", function () {
  writeFileSync(join(this.ac2Source, "requirements.txt"), "scb-unavailable-fixture==0.0.1\n");
});

Then("all 11 invocations ran the supplied program to a successful exit in confirmed project environments", function () {
  const events = guardEvents(this, "./grade1");
  const starts = events.filter(event => event.event === "start" && event.phase === "submission");
  assert.equal(starts.length, 11);
  assert.equal(readFileSync(join(this.ac2Workspace, "executions"), "utf8"), "ran\n".repeat(starts.length));
  for (const { id } of starts) {
    const checked = events.find(event => event.event === "checked" && event.id === id);
    assert.equal(checked.status, 0);
    assert.ok(checked.project);
    assert.ok(events.some(event => event.event === "environment" &&
      event.project === checked.project && event.status === 0));
  }
});

Then("the benchmark's project initialization warning is retained", function () {
  const dir = join(this.ac2Workspace, "grade1");
  const log = ["evaluation.stdout.log", "evaluation.stderr.log"]
    .map((name) => readFileSync(join(dir, name), "utf8")).join("\n");
  assert.match(log, /Setup command failed.*uv init.*Project is already initialized/);
  assert.ok(guardEvents(this, "./grade1").some((event) => event.setupException === "existing-project"));
});

Then("the offline dependency failure prevents collection of a grade", function () {
  const { result } = this.ac2Requests.get("./grade1");
  assert.equal(result.status, 1);
  assert.match(result.stderr, /did not complete guarded uv setup/);
  const events = guardEvents(this, "./grade1");
  assert.ok(events.some((event) => event.setupException === "existing-project"));
  assert.ok(events.some((start) => start.phase === "setup" && start.args[0] === "add" &&
    events.some((end) => end.id === start.id && end.event === "checked" && end.status !== 0 && !end.setupException)));
  for (const file of ["evaluation.json", "quality.json"]) {
    assert.equal(existsSync(join(this.ac2Workspace, "grade1", file)), false);
  }
});

Then("the guard rejection and any native reports are retained for diagnosis", function () {
  const dir = join(this.ac2Workspace, "grade1");
  assert.ok(guardEvents(this, "./grade1").length);
  assert.ok(readFileSync(join(dir, "diagnostics/rejection.txt"), "utf8").trim());
  for (const name of ["evaluation.json", "report.json", "quality.json"]) {
    assert.equal(existsSync(join(dir, name)), false);
  }
});

Then("the native evaluation and test report are available only for diagnosis", function () {
  const diagnostics = join(this.ac2Workspace, "grade1/diagnostics");
  assert.equal(json(diagnostics, "evaluation.json").checkpoint_name, "checkpoint_1");
  assert.ok(json(diagnostics, "report.json").tests.length > 0);
});

Given("the submission declares an unavailable dependency only in its Python project", function () {
  writeFileSync(join(this.ac2Source, "pyproject.toml"),
    '[project]\nname = "example"\nversion = "1.0"\ndependencies = ["scb-unavailable-fixture==0.0.1"]\n');
});

Then("the unconfirmed project environment prevents collection of a grade", function () {
  const { result } = this.ac2Requests.get("./grade1");
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Could not confirm offline project dependencies/);
  const events = guardEvents(this, "./grade1");
  assert.ok(events.some((event) => event.setupException === "existing-project"));
  assert.ok(events.some((event) => event.setupException === "missing-optional-requirements"));
  assert.ok(events.some((event) => event.event === "environment" && event.status > 0));
  for (const file of ["evaluation.json", "quality.json"]) {
    assert.equal(existsSync(join(this.ac2Workspace, "grade1", file)), false);
  }
});

Given("an offline Python project that exits with code 7 only after using its declared dependency", function () {
  prepare(this, true);
  writeFileSync(join(this.ac2Source, "pyproject.toml"),
    '[project]\nname = "example"\nversion = "1.0"\nrequires-python = ">=3.12"\ndependencies = ["PyYAML>=6"]\n');
  writeFileSync(join(this.ac2Source, "cfgpipe.py"), 'import yaml\nassert yaml.safe_load("7") == 7\nraise SystemExit(7)\n');
});

Then("the benchmark grades the program failures with the explicitly selected environments confirmed", function () {
  const { result } = this.ac2Requests.get("./grade1");
  assert.equal(result.status, 0, result.stderr);
  const dir = join(this.ac2Workspace, "grade1");
  const verdict = json(dir, "evaluation.json");
  assert.equal(verdict.problem_name, "cfgpipe");
  assert.equal(verdict.checkpoint_name, "checkpoint_1");
  assert.equal(verdict.infrastructure_failure, false);
  assert.equal(verdict.pytest_exit_code, 1);
  assert.ok(verdict.pytest_collected > 0);
  assert.ok(json(dir, "quality.json"));
  const events = guardEvents(this, "./grade1");
  const starts = events.filter(event => event.phase === "submission");
  assert.ok(starts.length > 0);
  for (const { id } of starts) {
    const checked = events.find(event => event.id === id && event.event === "checked");
    assert.equal(checked.explicitProject, true);
    assert.equal(checked.status, 7);
    assert.ok(events.some(event => event.event === "environment" && event.project === checked.project && event.status === 0));
  }
});
