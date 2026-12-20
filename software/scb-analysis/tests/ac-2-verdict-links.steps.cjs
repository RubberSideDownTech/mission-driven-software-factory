const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const {
  copyFileSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, renameSync,
  rmSync, symlinkSync, writeFileSync,
} = require("node:fs");
const { tmpdir } = require("node:os");
const { dirname, join, resolve } = require("node:path");
const { After, Given, Then, When } = require("@cucumber/cucumber");

const root = resolve(__dirname, "../../..");
const executable = join(root, "software/scb-problem/scb");
const archive = require("./synthetic-trial.cjs");
const fixture = join(root, "stories/fixtures/scb-handoffs/v1.json");

function json(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}

function put(path, data) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(data));
}

function prepare(world) {
  world.verdictWorkspace = mkdtempSync(join(tmpdir(), "scb-verdict-links-"));
  world.verdictTrial = join(world.verdictWorkspace, "trial");
  const staged = join(world.verdictWorkspace, "before-relocation");
  mkdirSync(staged);
  mkdirSync(join(world.verdictWorkspace, "home"));
  return staged;
}

function relocate(world, staged, index) {
  put(join(staged, "problem-run.json"), index);
  renameSync(staged, world.verdictTrial);
}

function copyCheckpoint(staged, original, row = original) {
  for (const field of ["verdict", "submission", "digest"]) {
    const destination = join(staged, row[field]);
    mkdirSync(dirname(destination), { recursive: true });
    copyFileSync(join(archive, original[field]), destination);
  }
}

function archiveWithVerdictLink(world, target) {
  const staged = prepare(world);
  const index = json(join(archive, "problem-run.json"));
  const [first, second] = index.results;
  for (const row of index.results) copyCheckpoint(staged, row);
  mkdirSync(join(staged, "checkpoint", "retry"), { recursive: true });
  copyFileSync(join(archive, first.verdict), join(staged, "checkpoint", "evaluation.json"));
  copyFileSync(join(archive, second.verdict), join(staged, "evaluation.json"));
  symlinkSync(target, join(staged, "link"), "dir");
  first.verdict = "link/../evaluation.json";
  world.selectedVerdict = first.verdict;
  relocate(world, staged, index);
  return { first, second };
}

Given("an archived trial whose verdict link crosses a symlink and a parent directory, with different verdicts at both destinations", function () {
  const { first, second } = archiveWithVerdictLink(this, "checkpoint/retry");
  const raw = json(`${this.verdictTrial}/${first.verdict}`);
  const normalized = json(resolve(this.verdictTrial, first.verdict));
  assert.equal(raw.checkpoint_name, first.checkpoint);
  assert.equal(normalized.checkpoint_name, second.checkpoint);
  assert.notDeepEqual(raw.pass_counts, normalized.pass_counts);
  this.expectedVerdict = raw;
});

Given("an archived trial whose verdict link crosses a dangling symlink, with another verdict at the normalized destination", function () {
  const { first, second } = archiveWithVerdictLink(this, "checkpoint/missing");
  assert.throws(() => json(`${this.verdictTrial}/${first.verdict}`), { code: "ENOENT" });
  assert.equal(json(resolve(this.verdictTrial, first.verdict)).checkpoint_name, second.checkpoint);
});

Given("an archived trial whose selected verdict leads into a sibling directory sharing the trial's path prefix", function () {
  const { first, second } = archiveWithVerdictLink(this, "../trial-copy/retry");
  const sibling = join(this.verdictWorkspace, "trial-copy");
  mkdirSync(join(sibling, "retry"), { recursive: true });
  const index = json(join(archive, "problem-run.json"));
  copyFileSync(join(archive, index.results[0].verdict), join(sibling, "evaluation.json"));
  assert.equal(json(`${this.verdictTrial}/${first.verdict}`).checkpoint_name, first.checkpoint);
  assert.equal(json(resolve(this.verdictTrial, first.verdict)).checkpoint_name, second.checkpoint);
});

Given("a relocated v1 trial with different measurements in the indexed and conventional evidence directories", function () {
  const staged = prepare(this);
  const examples = json(fixture);
  const index = examples.run;
  const archived = json(join(archive, "problem-run.json"));
  const [first, second] = index.results;
  copyCheckpoint(staged, archived.results[0], first);
  copyCheckpoint(staged, archived.results[1], second);

  const conventional = first.evidence;
  first.evidence = "measurements-link/../observations/";
  mkdirSync(join(staged, "retained", "retry"), { recursive: true });
  symlinkSync("retained/retry", join(staged, "measurements-link"), "dir");
  const measurement = {
    ...examples.measurement,
    checkpoint: first.checkpoint,
    quality: { ...examples.measurement.quality, report: null },
  };
  put(join(staged, "retained", "observations", "measurement.json"), measurement);
  put(join(staged, conventional, "measurement.json"), {
    ...measurement,
    graderAttempts: [{ ...measurement.graderAttempts[0], elapsedMs: 1 }],
  });
  put(join(staged, "observations", "measurement.json"), {
    ...measurement,
    graderAttempts: [{ ...measurement.graderAttempts[0], elapsedMs: 2 }],
  });

  relocate(this, staged, index);
  this.expectedMeasurement = {
    checkpoint: first.checkpoint,
    evidence: first.evidence,
    path: `${first.evidence}measurement.json`,
    data: measurement,
  };
});

Given("its indexed measurement links to a quality report that differs from the conventional copies", function () {
  const { data } = this.expectedMeasurement;
  const selected = "scorer-retained/selected.json";
  const quality = { fixture: "indexed scorer artifact" };
  data.quality.report = selected;
  put(join(this.verdictTrial, "retained", "observations", "measurement.json"), data);
  put(join(this.verdictTrial, selected), quality);
  put(join(this.verdictTrial, "retained", "observations", "grader", "quality.json"),
    { fixture: "copy beside indexed measurement" });
  put(join(this.verdictTrial, "checkpoint_1", "grader", "quality.json"),
    { fixture: "copy in default checkpoint directory" });
  this.expectedQualityReport = { path: selected, data: quality };
});

Given("a stopped v1 trial with a valid evaluation whose verdict reference is {string}", function (reference) {
  const staged = prepare(this);
  const index = json(fixture).run;
  const diagnostic = index.results[1];
  this.expectedDiagnostic = { checkpoint: diagnostic.checkpoint, path: diagnostic.verdict };
  this.expectedStop = index.reason;

  if (reference === "omitted") delete diagnostic.verdict;
  else if (reference === "null") diagnostic.verdict = null;
  else assert.equal(reference, "linked but unavailable");

  const archived = json(join(archive, "problem-run.json")).results[0];
  copyCheckpoint(staged, archived, index.results[0]);
  relocate(this, staged, index);
});

When("the analyst reconstructs the trial from its index", function () {
  this.verdictResult = spawnSync(executable, ["analyze", "--run", "./trial", "--output", "./analysis"], {
    cwd: this.verdictWorkspace,
    env: {
      HOME: join(this.verdictWorkspace, "home"),
      PATH: process.env.PATH ?? "/usr/bin:/bin",
      TMPDIR: this.verdictWorkspace,
      BUN_RUNTIME_TRANSPILER_CACHE_PATH: "0",
    },
    encoding: "utf8",
    timeout: 5000,
    killSignal: "SIGKILL",
  });
});

function exit(world, code) {
  const result = world.verdictResult;
  assert.ifError(result.error);
  assert.equal(result.signal, null);
  assert.equal(result.status, code, result.stderr);
  return result;
}

function noReport(world, message) {
  assert.match(exit(world, 1).stderr, message);
  assert.throws(() => lstatSync(join(world.verdictWorkspace, "analysis", "report.json")), { code: "ENOENT" });
}

function report(world) {
  assert.equal(exit(world, 0).stderr, "");
  return json(join(world.verdictWorkspace, "analysis", "report.json"));
}

Then("the report contains the verdict reached through the symlink and not the other copy", function () {
  const observation = report(this).checkpoints[0];
  assert.deepEqual(observation.verdict, {
    indexVersion: 1, evaluation: "valid", selected: true, path: this.selectedVerdict, data: this.expectedVerdict,
  });
});

Then("the report retains the dangling verdict link and marks it unavailable", function () {
  const observation = report(this).checkpoints[0];
  assert.equal(observation.verdict.selected, true);
  assert.equal(observation.verdict.path, this.selectedVerdict);
  assert.equal(observation.verdict.data, null);
  assert.match(observation.verdict.unavailable, /missing or unreadable/i);
});

Then("analysis identifies the escaping verdict link and publishes no report", function () {
  noReport(this, /Evidence path leaves the retained package: link\/\.\.\/evaluation\.json/);
});

Then("the report contains the measurement reached through the indexed evidence link", function () {
  const { checkpoint, evidence, path, data } = this.expectedMeasurement;
  const observation = report(this).checkpoints.find((row) => row.checkpoint === checkpoint);
  assert.ok(observation);
  assert.equal(observation.evidence, evidence);
  assert.deepEqual(observation.measurement, { path, data });
});

Then("the report contains the linked quality report's path and contents", function () {
  const observation = report(this).checkpoints.find(({ checkpoint }) =>
    checkpoint === this.expectedMeasurement.checkpoint);
  assert.ok(observation);
  assert.deepEqual(observation.qualityReport, this.expectedQualityReport);
});

Then("analysis identifies the missing verdict reference and publishes no report", function () {
  noReport(this, /checkpoint_2\.verdict is required when evaluation is valid/);
});

Then("the stopped trial's report retains the verdict link and marks the file unavailable", function () {
  const result = report(this);
  assert.equal(result.run.status, "stopped");
  assert.equal(result.run.reason, this.expectedStop);
  const diagnostic = result.checkpoints.find(({ checkpoint }) => checkpoint === this.expectedDiagnostic.checkpoint);
  assert.ok(diagnostic);
  assert.equal(diagnostic.implementation, "timed_out");
  assert.equal(diagnostic.purpose, "diagnostic");
  assert.equal(diagnostic.verdict.selected, true);
  assert.equal(diagnostic.verdict.evaluation, "valid");
  assert.equal(diagnostic.verdict.path, this.expectedDiagnostic.path);
  assert.equal(diagnostic.verdict.data, null);
  assert.match(diagnostic.verdict.unavailable, /missing or unreadable/i);
});

After({ tags: "@scb_analysis_verdict_links" }, function () {
  if (this.verdictWorkspace) rmSync(this.verdictWorkspace, { recursive: true, force: true });
});
