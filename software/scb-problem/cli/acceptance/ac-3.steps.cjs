const assert = require("node:assert/strict");
const { execFileSync, spawnSync } = require("node:child_process");
const {
  cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, readlinkSync, realpathSync, rmSync,
  statSync, symlinkSync, utimesSync, writeFileSync,
} = require("node:fs");
const { tmpdir } = require("node:os");
const { delimiter, dirname, join, resolve } = require("node:path");
const { After, Given, Then, When } = require("@cucumber/cucumber");
const { parse } = require("yaml");

const revision = "9cd9ca3a51c3d3e2a99d2488a25baf73a2204451";
const problem = "eve_jump_planner";
const tree = `${revision}:${problem}`;
const lab = resolve(__dirname, "../..");

function json(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}

function git(world, ...args) {
  const repo = world.ac3Env.SCBENCH_PROBLEMS_PATH;
  return execFileSync("git", ["-C", repo, "-c", `safe.directory=${repo}`, ...args], {
    env: world.ac3Env, maxBuffer: 32 * 1024 * 1024, timeout: 10_000,
  });
}

function installExecutable(path, fixture) {
  const body = readFileSync(join(__dirname, "fixtures", fixture), "utf8");
  writeFileSync(path, `#!${process.execPath}\n${body}`, { mode: 0o700 });
}

function invoke(world, args, env = world.ac3Env) {
  const result = spawnSync(world.ac3Cli, args, {
    cwd: world.ac3Cwd, env, encoding: "utf8", timeout: 30_000,
  });
  assert.ifError(result.error);
  assert.equal(result.signal, null);
  return result;
}

function runArgs(world) {
  return ["run", "--problem", world.ac3Problem ?? problem, "--assembly-line", world.ac3Line, "--output", "./trial"];
}

function events(world) {
  return readFileSync(join(world.ac3Fixtures, "events"), "utf8").split("\n").filter(Boolean).map(JSON.parse);
}

function trial(world, ...parts) {
  return join(world.ac3Cwd, "trial", ...parts);
}

function checkExit(result, code) {
  assert.equal(result.status, code, result.stderr || result.stdout);
}

Given("the pinned catalog and controlled executable handoffs for {string}", { timeout: 35_000 }, function (line) {
  assert.ok(process.env.SCB_TEST_CATALOG, "The isolated runner must provision SCB_TEST_CATALOG");
  const catalog = realpathSync(process.env.SCB_TEST_CATALOG);
  this.ac3Root = realpathSync(mkdtempSync(join(tmpdir(), "scb-run-ac3-")));
  this.ac3Line = line;
  this.ac3Cwd = join(this.ac3Root, "operator");
  const software = join(this.ac3Root, "software");
  const scratch = join(software, "scb-problem");
  const lines = join(software, "available-assembly-lines");
  const fixtures = this.ac3Fixtures = join(lines, "ac3-fixtures");
  const bin = join(this.ac3Root, "bin");
  const home = join(this.ac3Root, "home");
  for (const dir of [this.ac3Cwd, bin, home, join(scratch, "node_modules")]) {
    mkdirSync(dir, { recursive: true });
  }
  for (const tool of ["fabro", "slop-code", "scb-check", "uv", "uvx", "docker", "daytona"]) {
    writeFileSync(join(bin, tool), '#!/bin/sh\nprintf "%s\\n" "$0" >> "$TMPDIR/unexpected-tool"\nexit 99\n',
      { mode: 0o700 });
  }
  cpSync(join(lab, "scb"), join(scratch, "scb"));
  cpSync(join(lab, "package.json"), join(scratch, "package.json"));
  cpSync(join(lab, "cli"), join(scratch, "cli"), { recursive: true });
  cpSync(join(lab, "../scb-analysis"), join(software, "scb-analysis"), { recursive: true });
  symlinkSync(dirname(require.resolve("yaml/package.json")), join(scratch, "node_modules", "yaml"), "dir");
  const evaluator = join(fixtures, "evaluate.cjs");
  this.ac3Cli = join(scratch, "scb");
  this.ac3Env = {
    HOME: home,
    PATH: [bin, process.env.PATH ?? "/usr/bin:/bin"].join(delimiter),
    TMPDIR: this.ac3Root,
    SCBENCH_PROBLEMS_PATH: catalog,
    SCB_RUN_MODE: "controlled-offline",
    SCB_OFFLINE_EVALUATOR: evaluator,
    BUN_RUNTIME_TRANSPILER_CACHE_PATH: "0",
    GIT_CONFIG_NOSYSTEM: "1",
    GIT_CONFIG_GLOBAL: "/dev/null",
    GIT_NO_REPLACE_OBJECTS: "1",
    GIT_ALLOW_PROTOCOL: "",
    GIT_NO_LAZY_FETCH: "1",
  };

  const help = invoke(this, ["run", "--help"]);
  checkExit(help, 0);
  const setup = /Fixture setup \(replaces only the scratch assembly-line catalog\):\n([\s\S]+?)\n\n/.exec(help.stdout);
  assert.ok(setup, "Run help must provide a runnable fixture setup");
  execFileSync("/bin/sh", ["-c", setup[1]], {
    cwd: this.ac3Root, env: this.ac3Env, timeout: 10_000,
  });
  const catalogFile = join(lines, "catalog.json");
  writeFileSync(catalogFile, JSON.stringify({
    ...json(catalogFile),
    "alternate-line": { input: "task-v1", launcher: "ac3-fixtures/alternate-line" },
    unselected: { input: "task-v1", launcher: "ac3-fixtures/unselected" },
  }));
  for (const name of ["alternate-line", "unselected"]) {
    installExecutable(join(fixtures, name), "ac-3-line.cjs");
  }
});

const relativeResultPaths = {
  ordinary: { snapshot: "output/source/", evidence: "output/evidence/" },
  "dot-prefixed": { snapshot: "./output/source/", evidence: "./output/evidence/" },
  "embedded-dot": { snapshot: "output/./source/", evidence: "output/./evidence/" },
  parent: { snapshot: "output/staging/../source/", evidence: "output/staging/../evidence/" },
  "symlink-parent": { snapshot: "output/redirect/../source/", evidence: "output/redirect/../evidence/" },
};

function checkResultPaths(result, expected) {
  assert.deepEqual({ snapshot: result.snapshot, evidence: result.evidence }, expected);
}

Given("the selected launcher uses {string} relative result paths", function (spelling) {
  assert.ok(Object.hasOwn(relativeResultPaths, spelling), `Unknown result path spelling: ${spelling}`);
  this.ac3ResultPaths = relativeResultPaths[spelling];
  writeFileSync(join(this.ac3Fixtures, "stop"), spelling);
});

Given("the fixture evaluator will deliberately return an incomplete response on the first checkpoint", function () {
  writeFileSync(join(this.ac3Fixtures, "stop"), "selection-only");
});

When("the operator discovers and selects {string} for a whole-problem run", { timeout: 45_000 }, function (selectedProblem) {
  this.ac3Problem = selectedProblem;
  const listing = invoke(this, ["problems"]);
  checkExit(listing, 0);
  assert.ok(listing.stdout.split("\n").includes(`${selectedProblem}\t6`));
  this.ac3Result = invoke(this, runArgs(this));
});

Then("the retained plan and first handoffs identify the selected problem and no later checkpoint starts", { timeout: 30_000 }, function () {
  checkExit(this.ac3Result, 1);
  assert.match(this.ac3Result.stderr, /checkpoint_1 controlled evaluation: No complete matching controlled evaluation/);
  const selectedTree = `${revision}:${this.ac3Problem}`;
  const config = parse(git(this, "show", `${selectedTree}/config.yaml`).toString("utf8"));
  const ordered = Object.entries(config.checkpoints).sort(([, a], [, b]) => a.order - b.order).map(([id]) => id);
  assert.equal(ordered.length, 6);
  const [first] = ordered;
  assert.equal(first, "checkpoint_1");
  const index = json(trial(this, "problem-run.json"));
  assert.equal(index.problem, this.ac3Problem);
  assert.equal(index.revision, revision);
  assert.equal(index.assemblyLine, this.ac3Line);
  assert.equal(index.status, "stopped");
  assert.deepEqual(index.checkpoints, ordered);
  assert.deepEqual(index.results.map(({ checkpoint }) => checkpoint), ordered);
  const [launch, evaluation] = events(this);
  assert.deepEqual(events(this), [
    { role: "line", line: this.ac3Line, checkpoint: first, attemptId: launch.attemptId },
    { role: "evaluation", checkpoint: first, passed: 1 },
  ]);
  assert.equal(evaluation.checkpoint, first);
  const attemptDirectory = trial(this, "attempts", launch.attemptId);
  const request = json(join(attemptDirectory, "request.json"));
  const entryFile = `${config.entry_file}.py`;
  const expected = git(this, "show", `${selectedTree}/${first}.md`).toString("utf8")
    .replaceAll("%%%ENTRYPOINT:entry_file%%%", entryFile)
    .replaceAll("%%%ENTRYPOINT:entry_command%%%", `uv run ${entryFile}`);
  assert.equal(readFileSync(join(attemptDirectory, request.requirements), "utf8"), expected);
  assert.deepEqual(readdirSync(join(attemptDirectory, "input")).sort(), ["assets", "source", "task.md"]);
  assert.deepEqual(readdirSync(join(attemptDirectory, request.assets)), []);
  assert.deepEqual(readdirSync(join(attemptDirectory, request.startingFiles)), []);
  assert.deepEqual(json(trial(this, first, "grader", "evaluation.json")), {
    version: 1, evidenceKind: "controlled-offline", catalogRevision: revision,
    problem: this.ac3Problem, checkpoint: first, status: "interrupted", passed: 1, total: 2,
  });
  assert.equal(index.results[0].implementation, "completed");
  assert.equal(index.results[0].evaluation, "failed");
  assert.equal(index.results[0].verdict, null);
  assert.deepEqual(index.results[0].attemptIds, [launch.attemptId]);
  assert.deepEqual(readdirSync(trial(this, "attempts")), [launch.attemptId]);
  for (const row of index.results.slice(1)) {
    assert.equal(row.implementation, "not_started");
    assert.equal(row.evaluation, "not_started");
    assert.deepEqual(row.attemptIds, []);
    assert.ok(!existsSync(trial(this, row.checkpoint)));
  }
});

Given("the selected fixture produces {string} on checkpoint two", function (stop) {
  writeFileSync(join(this.ac3Fixtures, "stop"), stop);
});

When("the operator discovers problems and runs the whole problem with that line", { timeout: 45_000 }, function () {
  const listing = invoke(this, ["problems"]);
  checkExit(listing, 0);
  assert.ok(listing.stdout.split("\n").includes(`${problem}\t3`));
  this.ac3Result = invoke(this, runArgs(this));
});

Then("each current task and its declared assets reach only the selected line in order", { timeout: 30_000 }, function () {
  checkExit(this.ac3Result, 0);
  assert.match(this.ac3Result.stdout, /Controlled offline run complete \(not SCB grading\).*problem-run\.json/);
  const config = parse(git(this, "show", `${tree}/config.yaml`).toString("utf8"));
  const ordered = Object.entries(config.checkpoints).sort(([, a], [, b]) => a.order - b.order).map(([id]) => id);
  assert.deepEqual(ordered, ["checkpoint_1", "checkpoint_2", "checkpoint_3"]);
  assert.equal(config.static_assets.sde_dir.path, "sde");
  const assetPaths = git(this, "ls-tree", "-r", "--name-only", "-z", tree, "--", "sde")
    .toString("utf8").split("\0").filter(Boolean);
  assert.equal(assetPaths.length, 4);
  const pinnedAssets = assetPaths.map((path) => [path, git(this, "show", `${tree}/${path}`)]);
  const launches = events(this).filter(({ role }) => role === "line");
  assert.deepEqual(launches.map(({ checkpoint }) => checkpoint), ordered);
  assert.deepEqual(launches.map(({ line }) => line), Array(3).fill(this.ac3Line));
  assert.equal(new Set(launches.map(({ attemptId }) => attemptId)).size, 3);
  for (const launch of launches) {
    const directory = trial(this, "attempts", launch.attemptId);
    const request = json(join(directory, "request.json"));
    const expected = git(this, "show", `${tree}/${launch.checkpoint}.md`).toString("utf8")
      .replaceAll("%%%ENTRYPOINT:entry_file%%%", "did_he_say_jump.py")
      .replaceAll("%%%ENTRYPOINT:entry_command%%%", "uv run did_he_say_jump.py");
    assert.equal(readFileSync(join(directory, request.requirements), "utf8"), expected);
    assert.deepEqual(readdirSync(join(directory, "input")).sort(), ["assets", "source", "task.md"]);
    for (const [path, bytes] of pinnedAssets) {
      assert.deepEqual(readFileSync(join(directory, request.assets, path)), bytes);
    }
  }
});

Then("each returned snapshot goes to the same evaluator before the next task, including after zero fixture passes", function () {
  const index = json(trial(this, "problem-run.json"));
  assert.equal(index.problem, problem);
  assert.equal(index.revision, revision);
  assert.equal(index.assemblyLine, this.ac3Line);
  assert.equal(index.status, "complete");
  assert.equal(index.reason, null);
  assert.equal(index.evidenceKind, "controlled-offline");
  assert.equal(index.launcherDeadlineMs, 15_000);
  const log = events(this);
  assert.deepEqual(log.map(({ role, checkpoint }) => [role, checkpoint]),
    index.checkpoints.flatMap((checkpoint) => [["line", checkpoint], ["evaluation", checkpoint]]));
  assert.deepEqual(index.results.map(({ checkpoint }) => checkpoint), index.checkpoints);
  for (const [position, row] of index.results.entries()) {
    assert.equal(row.implementation, "completed");
    assert.equal(row.evaluation, "valid");
    assert.equal(row.purpose, "normal");
    assert.deepEqual(row.attemptIds, [log[position * 2].attemptId]);
    const verdict = json(trial(this, row.verdict));
    assert.equal(verdict.evidenceKind, "controlled-offline");
    assert.equal(verdict.passed, 0);
    const attemptDirectory = trial(this, "attempts", row.attemptIds[0]);
    const result = json(join(attemptDirectory, "result.json"));
    checkResultPaths(result, this.ac3ResultPaths);
    const snapshot = `${attemptDirectory}/${result.snapshot}`;
    assert.ok(statSync(`${attemptDirectory}/${result.evidence}`).isDirectory());
    const staged = trial(this, row.gradedSource);
    for (const file of ["nested/data.bin", "tool"]) {
      assert.deepEqual(readFileSync(join(staged, file)), readFileSync(`${snapshot}/${file}`));
    }
    assert.equal(statSync(join(staged, "tool")).mode & 0o777, 0o700);
    assert.deepEqual(readdirSync(staged).sort(), ["alias", "did_he_say_jump.py", "nested", "tool", "tool-copy"]);
    assert.equal(json(trial(this, row.submissionManifest)).checkpoint, row.checkpoint);
  }
});

Then("the relative entrypoint alias, directory alias and internal hard links survive evaluation and carry-forward", function () {
  const index = json(trial(this, "problem-run.json"));
  for (const [position, row] of index.results.entries()) {
    const graded = trial(this, row.gradedSource);
    const next = index.results[position + 1];
    const copies = next ? [graded, trial(this, "attempts", next.attemptIds[0], "input/source")] : [graded];
    for (const source of copies) {
      assert.equal(readlinkSync(join(source, "alias")), "nested/units");
      assert.deepEqual(readdirSync(join(source, "alias")), []);
      assert.equal(readlinkSync(join(source, "did_he_say_jump.py")), "alias/../main.py");
      assert.equal(readFileSync(join(source, "did_he_say_jump.py"), "utf8"), `checkpoint ${position + 1}\n`);
      const tool = statSync(join(source, "tool"));
      const copy = statSync(join(source, "tool-copy"));
      assert.equal(tool.ino, copy.ino);
      assert.equal(tool.dev, copy.dev);
      assert.equal(tool.nlink, 2);
    }
  }
});

Then("the retained trial can be analyzed without executing either fixture again", { timeout: 35_000 }, function () {
  const before = events(this);
  const result = invoke(this, ["analyze", "--run", "./trial", "--output", "./analysis"]);
  checkExit(result, 0);
  assert.match(result.stdout, /report\.json/);
  const report = json(join(this.ac3Cwd, "analysis", "report.json"));
  const index = json(trial(this, "problem-run.json"));
  assert.equal(report.run.runId, index.runId);
  assert.equal(report.run.status, "complete");
  assert.deepEqual(report.checkpoints.map(({ checkpoint }) => checkpoint), index.checkpoints);
  for (const [position, { verdict }] of report.checkpoints.entries()) {
    assert.equal(verdict.selected, true);
    assert.equal(verdict.path, index.results[position].verdict);
    assert.deepEqual(verdict.data, json(trial(this, verdict.path)));
    assert.equal(verdict.data.evidenceKind, "controlled-offline");
  }
  assert.deepEqual(events(this), before);
});

Then("repeating the run cannot overwrite the retained trial", { timeout: 35_000 }, function () {
  const before = events(this);
  const path = trial(this, "problem-run.json");
  const contents = readFileSync(path);
  const repeated = invoke(this, runArgs(this));
  checkExit(repeated, 2);
  assert.match(repeated.stderr, /Invalid --output.*must be new or empty/);
  assert.deepEqual(readFileSync(path), contents);
  assert.deepEqual(events(this), before);
});

Then("the retained trial identifies {string} and no later checkpoint starts", function (stop) {
  const expectations = {
    "a reported line timeout": [/timed_out: controlled fixture timeout/, "timed_out", "not_started"],
    "a reported line timeout with dot-prefixed paths": [/timed_out: controlled fixture timeout/, "timed_out", "not_started"],
    "an absolute result snapshot path": [/Invalid v1 launcher result fields/, null, "not_started"],
    "an escaping result evidence path": [/Launcher result path escapes the attempt directory/, null, "not_started"],
    "a result path with a missing intermediate directory": [/missing component: .*missing-staging/, null, "not_started"],
    "a result path with a file as an intermediate directory": [/non-directory: .*not-a-directory/, null, "not_started"],
    "a result symlink that leaves and reenters the attempt": [/Launcher result path escapes the attempt directory/, null, "not_started"],
    "a result for a different attempt": [/attempt ID mismatch/i, null, "not_started"],
    "no launcher result": [/result\.json/, null, "not_started"],
    "a malformed launcher result": [/JSON|parse/i, null, "not_started"],
    "an incomplete fixture evaluation": [/No complete matching controlled evaluation/, "completed", "failed"],
  };
  const [reason, implementation, evaluation] = expectations[stop];
  checkExit(this.ac3Result, 1);
  assert.match(this.ac3Result.stderr, /checkpoint_2.*problem-run\.json/);
  assert.match(this.ac3Result.stderr, reason);
  const index = json(trial(this, "problem-run.json"));
  assert.equal(index.status, "stopped");
  assert.match(index.reason, reason);
  assert.deepEqual(index.checkpoints, ["checkpoint_1", "checkpoint_2", "checkpoint_3"]);
  const [first, second, third] = index.results;
  assert.equal(first.evaluation, "valid");
  assert.equal(second.implementation, implementation);
  if (implementation === null) assert.match(second.controllerFailure, reason);
  else assert.equal(second.controllerFailure, null);
  assert.equal(second.launcherDeadline, null);
  assert.equal(second.evaluation, evaluation);
  assert.equal(second.verdict, null);
  assert.equal(third.implementation, "not_started");
  assert.deepEqual(third.attemptIds, []);
  assert.ok(!existsSync(trial(this, "checkpoint_3")));
  const log = events(this);
  assert.deepEqual(log.map(({ role, checkpoint }) => `${role}:${checkpoint}`), [
    "line:checkpoint_1", "evaluation:checkpoint_1", "line:checkpoint_2",
    ...(evaluation === "failed" ? ["evaluation:checkpoint_2"] : []),
  ]);
  assert.equal(readdirSync(trial(this, "attempts")).length, 2);
  if ([
    "a reported line timeout with dot-prefixed paths",
    "an absolute result snapshot path",
    "an escaping result evidence path",
  ].includes(stop)) {
    assert.deepEqual(second.attemptIds, [log[2].attemptId]);
    const attemptDirectory = trial(this, "attempts", second.attemptIds[0]);
    const result = json(join(attemptDirectory, "result.json"));
    assert.equal(result.attemptId, second.attemptIds[0]);
    if (stop === "a reported line timeout with dot-prefixed paths") {
      assert.equal(result.status, "timed_out");
      checkResultPaths(result, relativeResultPaths["dot-prefixed"]);
    } else {
      assert.equal(result.status, "completed");
      const expected = stop === "an absolute result snapshot path"
        ? { ...relativeResultPaths.ordinary, snapshot: `${join(attemptDirectory, "output/source")}/` }
        : { ...relativeResultPaths.ordinary, evidence: "./output/../../" };
      checkResultPaths(result, expected);
    }
  }
  if (stop === "a result symlink that leaves and reenters the attempt") {
    const attemptDirectory = trial(this, "attempts", log[2].attemptId);
    const result = json(join(attemptDirectory, "result.json"));
    assert.equal(result.snapshot, "output/back/../output/source/");
    assert.equal(realpathSync(`${attemptDirectory}/${result.snapshot}`), join(attemptDirectory, "output/source"));
  }
  if (evaluation === "failed") {
    const partial = json(trial(this, "checkpoint_2", "grader", "evaluation.json"));
    assert.equal(partial.status, "interrupted");
    assert.equal(partial.passed, 1);
  }
});

Given("the selected fixture returns {string} on checkpoint two", function (link) {
  writeFileSync(join(this.ac3Fixtures, "stop"), link);
  const external = this.ac3External = join(this.ac3Fixtures, "outside-snapshot");
  const contents = "not part of the submission\n";
  writeFileSync(external, contents);
  const old = new Date("2000-01-01T00:00:00Z");
  utimesSync(external, old, old);
  this.ac3ExternalAtime = statSync(external).atimeMs;
  assert.equal(readFileSync(external, "utf8"), contents);
  assert.ok(statSync(external).atimeMs > this.ac3ExternalAtime, "The filesystem must record a read of the external file");
  utimesSync(external, old, old);
});

Then("the run rejects {string} before evaluation without reading the external file or starting a later checkpoint", function (link) {
  const reasons = {
    "an absolute symlink": /Absolute source link/,
    "an escaping symlink": /Source link escapes the snapshot/,
    "a dangling symlink": /Dangling source link/,
    "a cyclic symlink chain": /Cyclic source link/,
    "a cyclic directory alias": /Cyclic source directory link/,
    "an external hard link": /Source hard link has names outside the snapshot/,
  };
  checkExit(this.ac3Result, 1);
  assert.match(this.ac3Result.stderr, /checkpoint_2 submission/);
  assert.match(this.ac3Result.stderr, reasons[link]);
  assert.equal(statSync(this.ac3External).atimeMs, this.ac3ExternalAtime);
  const index = json(trial(this, "problem-run.json"));
  assert.equal(index.status, "stopped");
  assert.match(index.reason, reasons[link]);
  const [first, second, third] = index.results;
  assert.equal(first.evaluation, "valid");
  assert.equal(second.implementation, "completed");
  assert.equal(second.evaluation, "not_started");
  assert.equal(second.verdict, null);
  assert.equal(third.implementation, "not_started");
  assert.deepEqual(third.attemptIds, []);
  assert.ok(!existsSync(trial(this, "checkpoint_2", "grader", "source")));
  assert.ok(!existsSync(trial(this, "checkpoint_3")));
  assert.deepEqual(events(this).map(({ role, checkpoint }) => [role, checkpoint]), [
    ["line", "checkpoint_1"], ["evaluation", "checkpoint_1"], ["line", "checkpoint_2"],
  ]);
});

When("the operator requests the whole run without enabling controlled execution", { timeout: 35_000 }, function () {
  const { SCB_RUN_MODE, ...env } = this.ac3Env;
  assert.equal(SCB_RUN_MODE, "controlled-offline");
  this.ac3Result = invoke(this, runArgs(this), env);
});

When("the operator appends help to the configured whole run", { timeout: 35_000 }, function () {
  this.ac3Result = invoke(this, [...runArgs(this), "--help"]);
});

Then("the command reports execution unavailable without touching the output or calling the fixtures", function () {
  checkExit(this.ac3Result, 1);
  assert.match(this.ac3Result.stderr, /request validated, but execution is not available/);
  assert.deepEqual(readdirSync(this.ac3Cwd), []);
  assert.deepEqual(events(this), []);
});

Then("the command displays run help without touching the output or calling the fixtures", function () {
  checkExit(this.ac3Result, 0);
  assert.match(this.ac3Result.stdout, /Usage: scb run/);
  assert.deepEqual(readdirSync(this.ac3Cwd), []);
  assert.deepEqual(events(this), []);
});

After({ tags: "@scb_lab_ac3" }, function () {
  if (!this.ac3Root) return;
  try {
    assert.deepEqual(readdirSync(this.ac3Root, { recursive: true })
      .filter((path) => path.endsWith("unexpected-tool")), []);
  } finally {
    rmSync(this.ac3Root, { recursive: true, force: true });
  }
});
