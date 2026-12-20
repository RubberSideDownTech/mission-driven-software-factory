const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const { createHash } = require("node:crypto");
const {
  chmodSync, copyFileSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readlinkSync,
  readdirSync, renameSync, rmSync, symlinkSync, writeFileSync,
} = require("node:fs");
const { tmpdir } = require("node:os");
const { delimiter, dirname, join, resolve } = require("node:path");
const { After, Given, Then, When } = require("@cucumber/cucumber");

const root = resolve(__dirname, "../../..");
const executable = join(root, "software/scb-problem/scb");
const archive = require("./synthetic-trial.cjs");
const fixture = join(root, "stories/fixtures/scb-handoffs/v1.json");

function json(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}

function put(path, value) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`);
}

function copy(from, to) {
  mkdirSync(dirname(to), { recursive: true });
  copyFileSync(from, to);
}

function snapshot(directory) {
  return readdirSync(directory, { recursive: true }).sort().map((name) => {
    const path = join(directory, name);
    const stat = lstatSync(path);
    const contents = stat.isSymbolicLink() ? readlinkSync(path)
      : stat.isFile() ? createHash("sha256").update(readFileSync(path)).digest("hex")
      : null;
    return { name, mode: stat.mode, mtimeMs: stat.mtimeMs, contents };
  });
}

function workspace(world) {
  world.ac2Workspace = mkdtempSync(join(tmpdir(), "scb-analysis-ac2-"));
  world.trial = join(world.ac2Workspace, "trial");
  world.output = join(world.ac2Workspace, "analysis");
  const bin = join(world.ac2Workspace, "bin");
  const home = join(world.ac2Workspace, "home");
  for (const dir of [bin, home]) mkdirSync(dir);
  for (const tool of ["fabro", "scb-check", "uv", "uvx", "pytest", "tar"]) {
    writeFileSync(join(bin, tool), '#!/bin/sh\nprintf "%s\\n" "$0" >> "$HOME/tool-calls"\nexit 1\n',
      { mode: 0o755 });
  }
  world.home = home;
  world.env = {
    HOME: home,
    PATH: [bin, process.env.PATH ?? "/usr/bin:/bin"].join(delimiter),
    TMPDIR: world.ac2Workspace,
    BUN_RUNTIME_TRANSPILER_CACHE_PATH: "0",
  };
}

function relocateArchive(world) {
  workspace(world);
  const staged = join(world.ac2Workspace, "original-location");
  const index = join(archive, "problem-run.json");
  copy(index, join(staged, "problem-run.json"));
  world.archiveIndex = json(index);
  for (const row of world.archiveIndex.results) {
    for (const path of [row.verdict, row.submission, row.digest]) {
      copy(join(archive, path), join(staged, path));
    }
  }
  renameSync(staged, world.trial);
}

Given("a relocated archived trial with extra unselected verdict copies", function () {
  relocateArchive(this);
  const first = this.archiveIndex.results[0];
  const verdict = json(join(this.trial, first.verdict));
  put(join(this.trial, first.checkpoint, "grader", "evaluation.json"),
    { ...verdict, pass_counts: { Core: 2, Functionality: 9, Regression: 0, Error: 0 } });
  copy(join(this.trial, first.verdict), join(this.trial, "inspection-copy", "evaluation.json"));
});

Given("a relocated archived trial whose selected verdict links outside the package", function () {
  relocateArchive(this);
  const selected = join(this.trial, this.archiveIndex.results[0].verdict);
  const outside = join(this.ac2Workspace, "outside.json");
  renameSync(selected, outside);
  symlinkSync(outside, selected);
});

Given("a relocated archived trial with an output alias into its retained files", function () {
  relocateArchive(this);
  const empty = join(this.trial, "empty");
  mkdirSync(empty);
  symlinkSync(empty, this.output, "dir");
});

Given("a relocated archived trial and separate report destinations on either side of a directory alias", function () {
  relocateArchive(this);
  const elsewhere = join(this.ac2Workspace, "elsewhere");
  mkdirSync(join(elsewhere, "staging"), { recursive: true });
  symlinkSync("elsewhere/staging", join(this.ac2Workspace, "link"), "dir");
  const relocated = join(elsewhere, "trial");
  renameSync(this.trial, relocated);
  this.trial = relocated;
  this.otherOutput = this.output;
  this.output = join(elsewhere, "analysis");
  mkdirSync(this.otherOutput);
  mkdirSync(this.output);
  this.analysisCwd = join(this.ac2Workspace, "analyst");
  mkdirSync(this.analysisCwd);
});

Given("a relocated archived trial and an empty analysis directory", function () {
  relocateArchive(this);
  mkdirSync(this.output);
});

Given("a relocated archived trial and an empty output directory the analyst cannot inspect", function () {
  relocateArchive(this);
  mkdirSync(this.output, { mode: 0o000 });
  this.restrictedOutput = true;
  assert.throws(() => readdirSync(this.output), { code: "EACCES" },
    "Run the permission test as the unprivileged test user");
});

function v1IndexFor(run, archived, trialCase) {
  const index = structuredClone(run);
  const second = index.results[1];
  switch (trialCase) {
    case "complete":
      index.status = "complete";
      index.reason = null;
      Object.assign(second, { implementation: "completed", purpose: "normal" });
      Object.assign(index.results[2], {
        attemptIds: ["a3"],
        implementation: "completed",
        evaluation: "valid",
        purpose: "normal",
        verdict: "checkpoint_3/grader/evaluation.json",
        submission: archived.results[2].submission,
        digest: archived.results[2].digest,
        evidence: "checkpoint_3/",
      });
      break;
    case "diagnostic grade":
      break;
    case "interrupted evaluation":
      index.reason = "evaluation interrupted";
      Object.assign(second, {
        implementation: "completed",
        evaluation: "interrupted",
        purpose: "normal",
        verdict: "checkpoint_2/grader/partial-evaluation.json",
      });
      break;
    default:
      assert.fail(`Unknown v1 trial case: ${trialCase}`);
  }

  index.results[0].attemptIds = ["a1-retry-0", "a1"];
  index.results.reverse();
  return index;
}

function materializeCheckpoint(staged, row, original, examples) {
  if (row.evidence === null) return;
  for (const field of ["verdict", "submission", "digest"]) {
    if (field === "verdict" && row.evaluation !== "valid") continue;
    if (row[field] !== null) copy(join(archive, original[field]), join(staged, row[field]));
  }
  for (const id of row.attemptIds) {
    const attempt = { ...examples.attempt, attemptId: id, runId: `v1-worker-${id}` };
    const directory = join(staged, "attempts", id);
    mkdirSync(join(directory, attempt.startingFiles), { recursive: true });
    put(join(directory, "attempt.json"), attempt);
  }
  const measurement = structuredClone(examples.measurement);
  measurement.checkpoint = row.checkpoint;
  if (row.evaluation === "interrupted") {
    measurement.quality.report = null;
    measurement.graderAttempts[0].elapsedMs = null;
    assert.ok(row.verdict);
    put(join(staged, row.verdict), {
      infrastructure_failure: true,
      pass_counts: { Core: 1 },
    });
  } else {
    measurement.quality.report = `${row.evidence}grader/quality.json`;
    put(join(staged, measurement.quality.report), { fixture: row.checkpoint });
  }
  put(join(staged, row.evidence, "measurement.json"), measurement);
}

function relocateV1(world, trialCase) {
  workspace(world);
  const staged = join(world.ac2Workspace, "v1-before-relocation");
  const examples = json(fixture);
  const archived = json(join(archive, "problem-run.json"));
  const index = v1IndexFor(examples.run, archived, trialCase);
  for (const row of index.results) {
    const original = archived.results.find(({ checkpoint }) => checkpoint === row.checkpoint);
    materializeCheckpoint(staged, row, original, examples);
  }
  put(join(staged, "problem-run.json"), index);
  renameSync(staged, world.trial);
  mkdirSync(world.output);
  world.v1Index = index;
}

Given("a relocated {string} v1 trial with indexed attempt and measurement evidence", function (trialCase) {
  relocateV1(this, trialCase);
});

Given("a relocated stopped v1 trial whose selected diagnostic verdict is {string}", function (condition) {
  relocateV1(this, "diagnostic grade");
  const diagnostic = this.v1Index.results.find(({ purpose }) => purpose === "diagnostic");
  this.diagnostic = diagnostic;
  const selected = join(this.trial, diagnostic.verdict);
  copy(selected, join(this.trial, "inspection-copy", "evaluation.json"));

  if (condition === "in an inaccessible directory") {
    this.restrictedVerdict = selected;
    this.expectedUnavailable = /Permission denied while resolving the evidence path/;
  } else {
    assert.equal(condition, "corrupt JSON");
    writeFileSync(selected, "{");
    this.expectedUnavailable = /File is not a JSON object/;
  }
});

When("the analyst runs {string}", function (invocation) {
  const [command, ...args] = invocation.split(/\s+/);
  assert.equal(command, "scb");
  this.before = snapshot(this.trial);
  const invoke = () => spawnSync(executable, args, {
    cwd: this.analysisCwd ?? this.ac2Workspace,
    env: this.env,
    encoding: "utf8",
    timeout: 5000,
    killSignal: "SIGKILL",
  });
  if (this.restrictedVerdict) {
    const directory = dirname(this.restrictedVerdict);
    const mode = lstatSync(directory).mode & 0o777;
    chmodSync(directory, 0o600);
    try {
      assert.throws(() => readFileSync(this.restrictedVerdict), { code: "EACCES" },
        "Run the permission test as the unprivileged test user");
      this.analysisResult = invoke();
      assert.equal(lstatSync(directory).mode & 0o777, 0o600);
    } finally {
      chmodSync(directory, mode);
    }
  } else {
    this.analysisResult = invoke();
  }
});

function exit(world, code) {
  const result = world.analysisResult;
  assert.ifError(result.error);
  assert.equal(result.signal, null);
  assert.equal(result.status, code, result.stderr);
  return result;
}

function readReport(world) {
  const result = exit(world, 0);
  assert.equal(result.stderr, "");
  const path = join(world.output, "report.json");
  assert.ok(result.stdout.includes(path));
  assert.deepEqual(readdirSync(world.output), ["report.json"]);
  return json(path);
}

Then("report.json identifies the archive and shows the three planned checkpoints from their selected verdicts", function () {
  const report = readReport(this);
  assert.equal(report.run.index, "problem-run.json");
  assert.equal(report.run.indexSha256,
    createHash("sha256").update(readFileSync(join(archive, "problem-run.json"))).digest("hex"));
  assert.equal(report.run.problem, "eve_jump_planner");
  assert.equal(report.run.status, "complete");
  assert.deepEqual(report.checkpoints.map(({ checkpoint }) => checkpoint), this.archiveIndex.checkpoints);
  for (const [position, observation] of report.checkpoints.entries()) {
    const path = this.archiveIndex.results[position].verdict;
    assert.deepEqual(observation.verdict, {
      indexVersion: 1, evaluation: "valid", selected: true, path, data: json(join(this.trial, path)),
    });
  }
});

function checkCheckpoint(trial, observation, row) {
  assert.equal(observation.implementation, row.implementation);
  assert.equal(observation.verdict.evaluation, row.evaluation);
  assert.equal(observation.purpose, row.purpose);
  assert.equal(observation.evidence, row.evidence);
  assert.deepEqual(observation.attempts.map(({ attemptId }) => attemptId), row.attemptIds);
  for (const attempt of observation.attempts) {
    const path = `attempts/${attempt.attemptId}/attempt.json`;
    assert.deepEqual(attempt.record, { path, data: json(join(trial, path)) });
  }

  if (row.evidence === null) {
    assert.equal(observation.measurement, null);
  } else {
    const path = `${row.evidence}measurement.json`;
    const data = json(join(trial, path));
    assert.deepEqual(observation.measurement, { path, data });
    assert.deepEqual(observation.qualityReport, data.quality.report === null
      ? null
      : { path: data.quality.report, data: { fixture: row.checkpoint } });
  }
  const selected = row.evaluation === "valid";
  assert.deepEqual(observation.verdict, {
    indexVersion: 1,
    evaluation: row.evaluation,
    selected,
    path: row.verdict,
    ...(selected ? { data: json(join(trial, row.verdict)) } : {}),
  });
}

Then("report.json identifies the {string} v1 run and follows its evidence in plan order", function (status) {
  const report = readReport(this);
  assert.equal(report.run.version, 1);
  assert.equal(report.run.runId, this.v1Index.runId);
  assert.equal(report.run.problem, this.v1Index.problem);
  assert.equal(report.run.status, status);
  assert.equal(report.run.reason, this.v1Index.reason);
  assert.deepEqual(report.checkpoints.map(({ checkpoint }) => checkpoint), this.v1Index.checkpoints);
  for (const observation of report.checkpoints) {
    const row = this.v1Index.results.find(({ checkpoint }) => checkpoint === observation.checkpoint);
    checkCheckpoint(this.trial, observation, row);
  }
});

Then("the interrupted checkpoint retains the link to its readable partial evaluation without publishing it as a verdict", function () {
  const row = this.v1Index.results.find(({ evaluation }) => evaluation === "interrupted");
  assert.ok(row?.verdict, "The interrupted checkpoint must index a partial result");
  assert.deepEqual(json(join(this.trial, row.verdict)), {
    infrastructure_failure: true,
    pass_counts: { Core: 1 },
  });
  const observation = readReport(this).checkpoints.find(({ checkpoint }) => checkpoint === row.checkpoint);
  assert.ok(observation);
  assert.deepEqual(observation.verdict, {
    indexVersion: 1, evaluation: "interrupted", selected: false, path: row.verdict,
  });
});

Then("analysis rejects the escaping evidence and does not publish a report", function () {
  assert.match(exit(this, 1).stderr, /evidence path leaves the retained package/i);
  assert.throws(() => lstatSync(this.output), { code: "ENOENT" });
});

Then("analysis rejects the output alias before writing a report", function () {
  assert.match(exit(this, 2).stderr, /--output must be outside the retained run/);
  assert.deepEqual(readdirSync(this.output), []);
});

Then("the report is written only at the destination reached through the alias", function () {
  assert.deepEqual(readdirSync(this.otherOutput), []);
  assert.deepEqual(readdirSync(this.output), ["report.json"]);
});

Then("analysis rejects the ambiguous output path without creating the missing directory or writing a report", function () {
  assert.match(exit(this, 2).stderr, /Cannot traverse '\.\.' after a missing directory/);
  assert.throws(() => lstatSync(join(this.ac2Workspace, "missing")), { code: "ENOENT" });
  assert.deepEqual(readdirSync(this.output), []);
});

Then("the report retains the unavailable diagnostic verdict link and the other readable observations", function () {
  const report = readReport(this);
  assert.equal(report.run.status, "stopped");
  assert.equal(report.run.reason, this.v1Index.reason);
  assert.deepEqual(report.checkpoints.map(({ checkpoint }) => checkpoint), this.v1Index.checkpoints);
  for (const observation of report.checkpoints) {
    const row = this.v1Index.results.find(({ checkpoint }) => checkpoint === observation.checkpoint);
    if (row !== this.diagnostic) {
      checkCheckpoint(this.trial, observation, row);
      continue;
    }
    assert.equal(observation.implementation, "timed_out");
    assert.equal(observation.purpose, "diagnostic");
    assert.equal(observation.verdict.selected, true);
    assert.equal(observation.verdict.evaluation, "valid");
    assert.equal(observation.verdict.path, row.verdict);
    assert.equal(observation.verdict.data, null);
    assert.match(observation.verdict.unavailable, this.expectedUnavailable);
  }
});

Then("analysis reports an operational failure and leaves the output empty", function () {
  assert.match(exit(this, 1).stderr, /Cannot inspect --output/);
  assert.equal(lstatSync(this.output).mode & 0o777, 0);
  chmodSync(this.output, 0o700);
  this.restrictedOutput = false;
  assert.deepEqual(readdirSync(this.output), []);
});

Then("reconstruction leaves the retained package unchanged and starts no external tools", function () {
  assert.deepEqual(snapshot(this.trial), this.before);
  assert.deepEqual(readdirSync(this.home), []);
});

After({ tags: "@scb_analysis_ac2" }, function () {
  if (this.restrictedOutput) chmodSync(this.output, 0o700);
  if (this.ac2Workspace) rmSync(this.ac2Workspace, { recursive: true, force: true });
});
