const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const { createHash } = require("node:crypto");
const {
  chmodSync, copyFileSync, lstatSync, mkdirSync, mkdtempSync, readFileSync,
  readdirSync, readlinkSync, renameSync, rmSync, symlinkSync, writeFileSync,
} = require("node:fs");
const { tmpdir } = require("node:os");
const { dirname, join, resolve } = require("node:path");
const { After, Given, Then, When } = require("@cucumber/cucumber");

const root = resolve(__dirname, "../../..");
const executable = join(root, "software/scb-problem/scb");
const archive = require("./synthetic-trial.cjs");
const fixture = join(root, "stories/fixtures/scb-handoffs/v1.json");
const indexName = "problem-run.json";

function json(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}

function stage(world) {
  world.ac8Workspace = mkdtempSync(join(tmpdir(), "scb-analysis-ac8-"));
  world.ac8Trial = join(world.ac8Workspace, "trial");
  world.ac8Output = join(world.ac8Workspace, "analysis");
  mkdirSync(join(world.ac8Workspace, "home"));
  const staged = join(world.ac8Workspace, "before-relocation");
  mkdirSync(staged);
  return staged;
}

function copyEvidence(staged, archivedLink, retainedLink = archivedLink) {
  const path = join(staged, retainedLink);
  mkdirSync(dirname(path), { recursive: true });
  copyFileSync(join(archive, archivedLink), path);
}

function relocateArchive(world, indexCondition = "readable") {
  const staged = stage(world);
  const index = json(join(archive, indexName));
  for (const row of index.results) {
    for (const field of ["verdict", "submission", "digest"]) copyEvidence(staged, row[field]);
  }
  if (indexCondition === "a directory") {
    mkdirSync(join(staged, indexName));
  } else if (indexCondition !== "missing") {
    copyEvidence(staged, indexName);
  }
  renameSync(staged, world.ac8Trial);
}

function occupiedOutput(world, entry) {
  relocateArchive(world);
  mkdirSync(world.ac8Output);
  writeFileSync(join(world.ac8Output, entry), '{"previous":"keep these bytes"}\n');
}

Given("a relocated archive and a previous analysis report", function () {
  occupiedOutput(this, "report.json");
});

Given("a relocated archive and an output directory containing {string}", function (entry) {
  occupiedOutput(this, entry);
});

Given("a relocated archive whose index is {string}", function (condition) {
  relocateArchive(this, condition);
  if (condition === "permission denied") {
    this.ac8RestrictedIndex = join(this.ac8Trial, indexName);
    chmodSync(this.ac8RestrictedIndex, 0o000);
    assert.throws(() => readFileSync(this.ac8RestrictedIndex), { code: "EACCES" },
      "Run the permission case as the unprivileged test user");
  }
});

Given("a relocated archive with an empty retained directory and aliases to retained files", function () {
  relocateArchive(this);
  mkdirSync(join(this.ac8Trial, "empty"));
  mkdirSync(join(this.ac8Trial, "nested"));
  mkdirSync(join(this.ac8Workspace, "empty"));
  symlinkSync("trial", join(this.ac8Workspace, "trial-link"), "dir");
  symlinkSync("trial/empty", join(this.ac8Workspace, "output-link"), "dir");
  symlinkSync("trial/nested", join(this.ac8Workspace, "bridge"), "dir");
});

Given("a relocated stopped v1 trial with a readable normal verdict and missing diagnostic evidence", function () {
  const staged = stage(this);
  const { run, attempt, measurement } = json(fixture);
  const [archived] = json(join(archive, indexName)).results;
  const [normal, diagnostic] = run.results;
  for (const field of ["verdict", "submission", "digest"]) {
    copyEvidence(staged, archived[field], normal[field]);
  }
  const id = normal.attemptIds[0];
  const attemptDirectory = join(staged, "attempts", id);
  mkdirSync(join(attemptDirectory, attempt.startingFiles), { recursive: true });
  writeFileSync(join(attemptDirectory, "attempt.json"), JSON.stringify({ ...attempt, attemptId: id }));
  const measurementDirectory = join(staged, normal.evidence);
  mkdirSync(measurementDirectory, { recursive: true });
  writeFileSync(join(measurementDirectory, "measurement.json"), JSON.stringify({
    ...measurement, checkpoint: normal.checkpoint, quality: { ...measurement.quality, report: null },
  }));
  writeFileSync(join(staged, indexName), JSON.stringify(run));
  renameSync(staged, this.ac8Trial);
  this.ac8Run = run;
  assert.throws(() => lstatSync(join(this.ac8Trial, diagnostic.verdict)), { code: "ENOENT" });
});

function fileContents(path) {
  try {
    return createHash("sha256").update(readFileSync(path)).digest("hex");
  } catch (error) {
    if (error.code !== "EACCES") throw error;
    return "permission denied";
  }
}

function snapshot(root) {
  function entries(directory) {
    return readdirSync(join(root, directory)).sort().flatMap((name) => {
      const relativePath = join(directory, name);
      const path = join(root, relativePath);
      const stat = lstatSync(path);
      const contents = stat.isSymbolicLink() ? readlinkSync(path) : stat.isFile() ? fileContents(path) : null;
      const entry = { relativePath, mode: stat.mode, mtime: stat.mtimeMs, ctime: stat.ctimeMs, contents };
      return stat.isDirectory() ? [entry, ...entries(relativePath)] : [entry];
    });
  }
  return entries("");
}

When("the analyst requests AC-8 analysis with {string}", function (argumentsText) {
  const cwd = this.ac8Workspace;
  this.ac8Before = snapshot(cwd);
  this.ac8Result = spawnSync(executable, ["analyze", ...argumentsText.split(/\s+/)], {
    cwd,
    env: {
      HOME: join(cwd, "home"),
      PATH: process.env.PATH ?? "/usr/bin:/bin",
      TMPDIR: cwd,
      BUN_RUNTIME_TRANSPILER_CACHE_PATH: "0",
    },
    encoding: "utf8",
    timeout: 5000,
    killSignal: "SIGKILL",
  });
});

function exit(world, status) {
  const result = world.ac8Result;
  assert.ifError(result.error);
  assert.equal(result.signal, null);
  assert.equal(result.status, status, result.stderr);
  return result;
}

function rejection(world, status, diagnostic) {
  const result = exit(world, status);
  assert.equal(result.stdout, "");
  assert.match(result.stderr, diagnostic);
}

Then("analysis rejects the invocation and identifies {string} as required", function (flag) {
  rejection(this, 2, new RegExp(`${flag} is required`));
});

Then("analysis reports that it cannot open problem-run.json", function () {
  rejection(this, 1, /Cannot open problem-run\.json:/);
  if (this.ac8RestrictedIndex) assert.match(this.ac8Result.stderr, /permission denied/i);
});

Then("analysis rejects the nonempty output directory", function () {
  rejection(this, 2, /--output must be empty/);
});

Then("analysis rejects the destination because it resolves inside the retained run", function () {
  rejection(this, 2, /--output must be outside the retained run/);
});

Then("the retained files and existing output are unchanged", function () {
  assert.deepEqual(snapshot(this.ac8Workspace), this.ac8Before);
  if (this.ac8RestrictedIndex) {
    chmodSync(this.ac8RestrictedIndex, 0o600);
    assert.deepEqual(readFileSync(this.ac8RestrictedIndex), readFileSync(join(archive, indexName)));
  }
});

Then("analysis writes a report with the stop reason, readable grade and unavailable observations", function () {
  const result = exit(this, 0);
  const path = join(this.ac8Output, "report.json");
  assert.equal(result.stderr, "");
  assert.ok(result.stdout.includes(path));
  const report = json(path);
  const [normal, diagnostic, unattempted] = report.checkpoints;
  assert.equal(report.run.runId, this.ac8Run.runId);
  assert.equal(report.run.status, "stopped");
  assert.equal(report.run.reason, this.ac8Run.reason);
  assert.deepEqual(report.checkpoints.map(({ checkpoint }) => checkpoint), this.ac8Run.checkpoints);
  assert.equal(normal.correctness.kind, "normal");
  assert.equal(normal.correctness.counts.strict.passed, 1);
  assert.ok(normal.attempts[0].record.data);
  assert.ok(normal.measurement.data);
  assert.equal(diagnostic.implementation, "timed_out");
  assert.equal(diagnostic.verdict.path, this.ac8Run.results[1].verdict);
  assert.equal(diagnostic.verdict.selected, true);
  assert.equal(diagnostic.verdict.data, null);
  assert.match(diagnostic.verdict.unavailable, /missing or unreadable/i);
  assert.equal(diagnostic.correctness.kind, "unavailable");
  assert.equal(diagnostic.attempts[0].record.data, null);
  assert.equal(diagnostic.measurement.data, null);
  assert.equal(unattempted.implementation, "not_started");
  assert.equal(unattempted.correctness.kind, "unavailable");
});

Then("only the new report is added", function () {
  assert.deepEqual(readdirSync(this.ac8Output), ["report.json"]);
  const unchanged = snapshot(this.ac8Workspace)
    .filter(({ relativePath }) => relativePath !== "analysis" && relativePath !== join("analysis", "report.json"));
  assert.deepEqual(unchanged, this.ac8Before);
});

After({ tags: "@scb_analysis_ac8" }, function () {
  if (this.ac8Workspace) rmSync(this.ac8Workspace, { recursive: true, force: true });
});
