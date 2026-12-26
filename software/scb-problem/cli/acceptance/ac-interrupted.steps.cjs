const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const { execFileSync } = require("node:child_process");
const { appendFileSync, existsSync, readFileSync, renameSync, statSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");
const { Given, Then } = require("@cucumber/cucumber");

const read = file => JSON.parse(readFileSync(file, "utf8"));
const line = world => join(world.ac3Fixtures, "plain-doer.cjs");

Given("the controller is interrupted during implementation before a result exists", function () {
  writeFileSync(line(this), `#!${process.execPath}
const fs = require("node:fs");
const { join } = require("node:path");
const directory = process.argv[2];
const controller = Number(fs.readFileSync(join(__dirname, "controller-pid"), "utf8"));
if (controller !== process.ppid) process.exit(2);
fs.writeFileSync(join(directory, "partial.log"), "controlled observation");
process.kill(controller, "SIGKILL");
`);
});

Then("a fresh reader can repeat analysis after moving the stopped run", { timeout: 15_000 }, function () {
  const root = this.ac3Root;
  this.moved = join(root, "moved");
  renameSync(join(this.ac3Cwd, "trial"), this.moved);
  for (const output of ["first", "repeat"]) {
    execFileSync(this.analysisCli ?? this.ac3Cli, ["analyze", "--run", "moved", "--output", output], {
      cwd: root, env: { PATH: this.ac3Env.PATH, HOME: this.ac3Env.HOME }, timeout: 5000,
    });
  }
  const report = read(join(root, "first/report.json"));
  assert.deepEqual(report, read(join(root, "repeat/report.json")));
  assert.equal(report.run.elapsedMs, read(join(this.moved, "problem-run.json")).elapsedMs);
  assert.equal(report.checkpoints.length, 3);
  assert.equal(report.checkpoints[0].verdict.selected, false);
  assert.equal(report.checkpoints[1].measurement, null);
  this.first = report.checkpoints[0];
  if (!this.first.attempts.length) return;
  this.attempt = join(this.moved, "attempts", this.first.attempts[0].attemptId);
  this.record = this.first.attempts[0].record.data;
});

Then("the indexed checkpoint retains the original and resolved inputs", function () {
  const { measurement, evidence } = this.first;
  assert.ok(measurement?.data, "missing measurement record for a started checkpoint");
  assert.equal(measurement.path, evidence + "measurement.json");
  assert.equal(measurement.data.checkpoint, this.first.checkpoint);
  assert.equal(measurement.data.quality, null);
  const original = readFileSync(join(this.moved, evidence, measurement.data.originalStatement), "utf8");
  const expected = execFileSync("git", ["-C", this.ac3Env.SCBENCH_PROBLEMS_PATH, "show",
    read(join(this.moved, "problem-run.json")).revision + ":eve_jump_planner/checkpoint_1.md"],
    { env: this.ac3Env, encoding: "utf8" });
  assert.ok(original === expected, "original statement changed");
  const config = execFileSync("git", ["-C", this.ac3Env.SCBENCH_PROBLEMS_PATH, "show",
    read(join(this.moved, "problem-run.json")).revision + ":eve_jump_planner/config.yaml"],
    { env: this.ac3Env, encoding: "utf8" });
  const file = require("yaml").parse(config).entry_file + ".py";
  const task = readFileSync(join(this.attempt, this.record.inputs.requirements), "utf8");
  assert.ok(task === original.replaceAll("%%%ENTRYPOINT:entry_file%%%", file)
    .replaceAll("%%%ENTRYPOINT:entry_command%%%", "uv run " + file), "resolved statement changed");
  assert.ok(existsSync(join(this.attempt, this.record.inputs.assets)));
  assert.ok(existsSync(join(this.attempt, this.record.startingFiles)));
});

Then("the reader sees no grader attempts", function () {
  assert.deepEqual(this.first.measurement.data.graderAttempts, []);
});

Then("the attempt has no observed line outcome, source, usage or duration", function () {
  assert.equal(read(join(this.moved, "problem-run.json")).elapsedMs, null);
  assert.equal(this.record.attemptId, this.first.attempts[0].attemptId);
  for (const key of ["runId", "outcome", "snapshot", "requested", "observed", "elapsedMs", "tokens", "chargeUsd"]) {
    assert.equal(this.record[key], null, key);
  }
  assert.equal(this.first.implementation, null);
  assert.equal(this.first.attempts[0].launcherResult.state, "unavailable");
  assert.equal(readFileSync(join(this.attempt, "partial.log"), "utf8"), "controlled observation");
  assert.ok(!existsSync(join(this.attempt, "result.json")));
});

Then("the interrupted measurement identifies the submitted snapshot and one pending grading attempt", function () {
  assert.equal(read(join(this.moved, "problem-run.json")).elapsedMs, null);
  const attempts = this.first.measurement.data.graderAttempts;
  assert.equal(attempts.length, 1);
  const [grade] = attempts;
  assert.equal(grade.status, "started");
  assert.ok(grade.runId);
  assert.equal(grade.elapsedMs, null);
  assert.equal(grade.chargeUsd, null);
  assert.equal(grade.tokens, null);
  assert.equal(grade.submittedSource.attemptId, this.record.attemptId);
  assert.equal(join(this.moved, grade.submittedSource.path), join(this.attempt, this.record.snapshot));
  const source = join(this.moved, grade.submittedSource.path);
  const file = join(source, "work.txt");
  assert.equal(readFileSync(file, "utf8"), "available work\n");
  const content = createHash("sha256").update("available work\n").digest("hex");
  const expected = createHash("sha256")
    .update(JSON.stringify(["", "directory", statSync(source).mode & 0o777]))
    .update(JSON.stringify(["work.txt", "file", statSync(file).mode & 0o777, "work.txt", content]))
    .digest("hex");
  assert.equal(grade.submittedSource.sourceDigest, expected);
});

Then("the reader sees the reported timeout and no selected grade despite the result files", function () {
  assert.equal(this.record.outcome, "timed_out");
  assert.equal(this.first.purpose, "diagnostic");
  assert.equal(this.first.verdict.selected, false);
  assert.equal(this.first.submission, null);
  assert.equal(this.first.digest, null);
  assert.ok(existsSync(join(this.moved, this.first.evidence, "grader/evaluation.json")));
});

Given("the launcher returns a matching attempt but has replaced its task text", function () {
  appendFileSync(line(this), '\nwriteFileSync(join(directory, request.requirements), "replacement");\n');
});

Then("the controller refuses the changed input before diagnosis", function () {
  const index = read(join(this.ac3Cwd, "trial/problem-run.json"));
  assert.equal(this.ac6Result.status, 1);
  assert.equal(index.results[0].evaluation, "not_started");
  assert.match(index.results[0].secondaryFailure.reason, /supplied input/);
  assert.equal(readFileSync(join(this.ac3Fixtures, "events"), "utf8").trim().split("\n").length, 1);
});

Given("the grader returns a valid report but changes the submitted snapshot after copying it", function () {
  appendFileSync(this.ac3Env.SCB_ISOLATED_GRADER, '\nwriteFileSync(join(source, "work.txt"), "changed");\n');
});

Then("the original timeout stands and the changed submission prevents verdict selection", function () {
  const root = join(this.ac3Cwd, "trial");
  const [row] = read(join(root, "problem-run.json")).results;
  assert.equal(this.ac6Result.status, 1);
  assert.equal(row.implementation, "timed_out");
  assert.equal(row.evaluation, "failed");
  assert.match(row.secondaryFailure.reason, /submitted snapshot changed/);
  assert.equal(row.verdict, null);
  const measurement = read(join(root, row.evidence, "measurement.json"));
  assert.equal(measurement.graderAttempts[0].status, "failed");
  assert.equal(measurement.graderAttempts[0].submittedSource.attemptId, row.attemptIds[0]);
  assert.equal(measurement.quality, null);
});

Then("the replacement is distinct from the retained task", function () {
  const request = read(join(this.attempt, "request.json"));
  assert.notEqual(request.requirements, this.record.inputs.requirements);
  assert.equal(readFileSync(join(this.attempt, request.requirements), "utf8"), "replacement");
});

Given("the controller is interrupted while staging the line inputs", function () {
  const hook = join(this.ac3Root, "interrupt.cjs");
  writeFileSync(hook, `
const fs = require("node:fs");
const write = fs.writeFileSync;
fs.writeFileSync = (path, ...args) => {
  if (String(path).endsWith("/input/task.md")) process.kill(process.pid, "SIGKILL");
  return write(path, ...args);
};
`);
  const wrapper = join(this.ac3Root, "interrupt");
  writeFileSync(wrapper, `#!/bin/sh
exec bun --preload "${hook}" "${this.ac3Cli}" "$@"
`, { mode: 0o700 });
  this.analysisCli = this.ac3Cli;
  this.ac3Cli = wrapper;
});

Then("the started checkpoint identifies preparation but no dispatched attempt", function () {
  const index = read(join(this.moved, "problem-run.json"));
  assert.match(index.reason, /preparing implementation handoff/);
  assert.equal(index.elapsedMs, null);
  assert.deepEqual(this.first.attempts, []);
  assert.equal(this.first.implementation, "not_started");
  assert.deepEqual(this.first.measurement.data.graderAttempts, []);
  assert.equal(readFileSync(join(this.ac3Fixtures, "events"), "utf8"), "");
});
