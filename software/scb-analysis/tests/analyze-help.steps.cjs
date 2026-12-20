const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const {
  mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, utimesSync, writeFileSync,
} = require("node:fs");
const { tmpdir } = require("node:os");
const { delimiter, dirname, join, resolve } = require("node:path");
const { After, Given, Then, When } = require("@cucumber/cucumber");

const executable = resolve(__dirname, "../../scb-problem/scb");

function prepareWorkspace(world) {
  world.workspace = mkdtempSync(join(tmpdir(), "scb-analyze-help-"));
  const home = join(world.workspace, "home");
  const bin = join(world.workspace, "bin");
  mkdirSync(home);
  mkdirSync(bin);
  writeFileSync(
    join(bin, "fabro"),
    '#!/bin/sh\n: > "$HOME/fabro-invoked"\nexit 1\n',
    { mode: 0o755 },
  );
  world.env = {
    HOME: home,
    PATH: [bin, process.env.PATH ?? "/usr/bin:/bin"].join(delimiter),
    BUN_RUNTIME_TRANSPILER_CACHE_PATH: "0",
  };
}

Given("no retained experiment, output directory, or credentials", function () {
  prepareWorkspace(this);
});

Given("a readable run index at {string} and no output directory or credentials", function (path) {
  prepareWorkspace(this);
  this.index = resolve(this.workspace, path);
  mkdirSync(dirname(this.index), { recursive: true });
  const sentinel = '{"version":1,"runId":"help-read-sentinel"}\n';
  writeFileSync(this.index, sentinel);

  const old = new Date("2000-01-01T00:00:00Z");
  utimesSync(this.index, old, old);
  const beforeControlRead = statSync(this.index).atimeMs;
  assert.equal(readFileSync(this.index, "utf8"), sentinel);
  assert.ok(statSync(this.index).atimeMs > beforeControlRead,
    "The test filesystem must record reads of the sentinel index");
  utimesSync(this.index, old, old);
  this.unreadAtime = statSync(this.index).atimeMs;
  assert.equal(this.unreadAtime, beforeControlRead);
});

When("I run {string}", function (invocation) {
  const [command, ...args] = invocation.split(/\s+/);
  assert.equal(command, "scb");
  this.entriesBeforeHelp = readdirSync(this.workspace, { recursive: true }).sort();
  this.result = spawnSync(executable, args, {
    cwd: this.workspace,
    env: this.env,
    encoding: "utf8",
    timeout: 3000,
    killSignal: "SIGKILL",
  });
});

Then("the command exits successfully", function () {
  assert.ifError(this.result.error);
  assert.equal(this.result.signal, null);
  assert.equal(this.result.status, 0, this.result.stderr);
});

Then("the help explains how to reconstruct a retained experiment", function () {
  assert.match(this.result.stdout, /reconstruct a retained SCB experiment/i);
  assert.match(this.result.stdout, /index points to the evidence/i);
});

Then("the help says the required run directory contains problem-run.json and the required output directory receives report.json", function () {
  const help = this.result.stdout;
  assert.match(help, /^Usage:\s+scb analyze --run <dir> --output <dir>$/m);
  const requiredArguments = help.match(/(?:^|\r?\n)Required arguments:\r?\n([\s\S]+?)(?:\r?\n\r?\n|$)/);
  assert.ok(requiredArguments, "Expected a required arguments section");
  const descriptions = requiredArguments[1].trim().split(/\r?\n\s*(?=--)/)
    .map((description) => description.replace(/\s+/g, " "));
  assert.ok(descriptions.some((description) =>
    /^--run <dir> Retained experiment directory containing problem-run\.json\./.test(description)),
    "The required run directory must be described as containing problem-run.json");
  assert.ok(descriptions.some((description) =>
    /^--output <dir> New or empty directory outside the retained run\. The command saves report\.json here\./.test(description)),
    "The required output directory must be described as receiving report.json");
});

Then("the help shows {string} as an example", function (example) {
  const exampleLines = this.result.stdout.split(/\r?\n/).map((line) => line.trim());
  const heading = exampleLines.indexOf("Example:");
  assert.notEqual(heading, -1);
  assert.equal(exampleLines[heading + 1], example);
});

Then("the help distinguishes run-relative report links from attempt-relative starting files and native evidence", function () {
  const help = this.result.stdout.replace(/\s+/g, " ");
  assert.match(help, /Report links to verdicts, measurements, and attempt records are relative to the run directory\./i);
  assert.match(help, /Links inside a retained attempt record, including startingFiles and nativeEvidence\.path, are relative to the directory containing that record's attempt\.json\./);
});

Then("the run index is not read", function () {
  assert.equal(statSync(this.index).atimeMs, this.unreadAtime,
    "Help must not read the available run index");
});

Then("no analysis output is created and no worker is started", function () {
  assert.deepEqual(readdirSync(this.workspace, { recursive: true }).sort(), this.entriesBeforeHelp);
  assert.deepEqual(readdirSync(join(this.workspace, "home")), []);
});

After({ tags: "@scb_analysis_help" }, function () {
  if (this.workspace) rmSync(this.workspace, { recursive: true, force: true });
});
