const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const {
  mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync,
  utimesSync, writeFileSync,
} = require("node:fs");
const { tmpdir } = require("node:os");
const { delimiter, join, resolve } = require("node:path");
const { After, Given, When, Then } = require("@cucumber/cucumber");

const launcher = resolve(__dirname, "../../scb");
const handoffFixture = resolve(__dirname, "../../../../stories/fixtures/scb-handoffs/v1.json");
const indexName = "problem-run.json";

Given("an operator with no credentials, operational configuration, or task files", function () {
  this.sandbox = mkdtempSync(join(tmpdir(), "scb-help-"));
  this.bunCache = mkdtempSync(join(tmpdir(), "scb-help-bun-cache-"));
  this.cwd = join(this.sandbox, "cwd");
  this.home = join(this.sandbox, "home");
  this.bin = join(this.sandbox, "bin");
  for (const dir of [this.cwd, this.home, this.bin]) mkdirSync(dir);

  for (const name of ["fabro", "scb-check", "uv"]) {
    writeFileSync(join(this.bin, name),
      '#!/bin/sh\nprintf "%s\\n" "$0" >> "$HOME/tool-invocations"\nexit 1\n',
      { mode: 0o755 });
  }
});

Given("readable run indexes in the working directory and in {string}", function (runDir) {
  this.runDir = resolve(this.cwd, runDir);
  mkdirSync(this.runDir);
  const index = JSON.stringify(JSON.parse(readFileSync(handoffFixture, "utf8")).run);
  const oldAccess = new Date("2000-01-01T00:00:00Z");
  this.indexes = [this.cwd, this.runDir].map((directory) => {
    const path = join(directory, indexName);
    writeFileSync(path, index);
    const modified = statSync(path).mtime;

    utimesSync(path, oldAccess, modified);
    const beforeRead = statSync(path).atimeMs;
    assert.equal(readFileSync(path, "utf8"), index);
    assert.ok(statSync(path).atimeMs > beforeRead,
      `Cannot check for reads: the positive-control read did not update atime for ${path}`);
    utimesSync(path, oldAccess, modified);
    const { atimeMs, mtimeMs, ctimeMs } = statSync(path);
    return { path, atimeMs, mtimeMs, ctimeMs };
  });
});

After({ tags: "@scb_lab_help" }, function () {
  if (this.bunCache) rmSync(this.bunCache, { recursive: true, force: true });
  if (this.sandbox) rmSync(this.sandbox, { recursive: true, force: true });
});

When("the operator runs {string}", function (invocation) {
  const [command, ...args] = invocation.split(/\s+/);
  assert.equal(command, "scb");
  this.result = spawnSync(launcher, args, {
    cwd: this.cwd,
    encoding: "utf8",
    env: {
      HOME: this.home,
      XDG_CONFIG_HOME: join(this.home, "config"),
      XDG_STATE_HOME: join(this.home, "state"),
      XDG_CACHE_HOME: join(this.home, "cache"),
      XDG_DATA_HOME: join(this.home, "data"),
      PATH: `${this.bin}${delimiter}${process.env.PATH ?? ""}`,
      TMPDIR: this.sandbox,
      BUN_RUNTIME_TRANSPILER_CACHE_PATH: "0",
      BUN_INSTALL_CACHE_DIR: this.bunCache,
    },
    timeout: 4000,
  });
});

Then("help exits successfully without starting work or writing files", function () {
  assert.ifError(this.result.error);
  assert.equal(this.result.signal, null);
  assert.equal(this.result.status, 0, this.result.stderr);
  assert.equal(this.result.stderr, "");
  assert.ok(this.result.stdout.trim(), "Expected help on stdout");
  if (this.runDir) {
    assert.deepEqual(readdirSync(this.cwd).sort(), [indexName, "trial"]);
    assert.deepEqual(readdirSync(this.runDir), [indexName]);
  } else {
    assert.deepEqual(readdirSync(this.cwd), [], "The working directory must remain empty");
  }
  assert.deepEqual(readdirSync(this.home), [], "No tools may launch or write operator state");
  assert.deepEqual(readdirSync(this.sandbox).sort(), ["bin", "cwd", "home"]);
});

Then("the command list explains these choices:", function (table) {
  const lines = this.result.stdout.split("\n").map((line) => line.trim().replace(/\s+/g, " "));
  for (const { command, purpose } of table.hashes()) {
    assert.ok(lines.includes(`${command} ${purpose}`), `Missing command description: ${command}`);
  }
});

Then("help explains the purpose {string}", function (purpose) {
  assert.ok(this.result.stdout.includes(purpose), `Missing purpose: ${purpose}`);
});

Then("help advertises usage {string}", function (usage) {
  assert.ok(this.result.stdout.split("\n").includes(`Usage: ${usage}`), `Missing usage: ${usage}`);
});

Then("help explains that listing problems requires no arguments", function () {
  assert.match(this.result.stdout, /(?:^|\n)No arguments are required\./);
});

Then("help describes these inputs as required with no defaults:", function (table) {
  const section = this.result.stdout.split(/\r?\n[ \t]*\r?\n/)
    .find((paragraph) => paragraph.startsWith("Required inputs (no defaults):\n"));
  assert.ok(section, "Expected a section marking the inputs as required and without defaults");

  const entries = section.split(/\r?\n/).slice(1).map((line) => line.trim())
    .join("\n").split(/\n(?=--)/).map((entry) => entry.replace(/\s+/g, " "));
  assert.deepEqual(entries, table.hashes().map(({ input, meaning }) => `${input} ${meaning}`));
});

Then("help shows the example {string}", function (example) {
  const lines = this.result.stdout.split("\n").map((line) => line.trim());
  assert.ok(lines.some((line, i) => line === "Example:" && lines[i + 1] === example),
    `Missing example: ${example}`);
});

Then("help describes the result {string}", function (result) {
  assert.ok(this.result.stdout.includes(result), `Missing result: ${result}`);
});

Then("help points to the repository assembly-line catalog {string}", function (catalog) {
  assert.ok(this.result.stdout.includes(catalog), `Missing catalog reference: ${catalog}`);
});

Then("help identifies plain-doer as a compatible v1 line in the shipped catalog", function () {
  assert.match(this.result.stdout, /The shipped catalog lists plain-doer as a compatible v1 line\./);
});

Then("help explains whether {string} can start work", function (command) {
  const help = this.result.stdout.replace(/\s+/g, " ");
  if (command === "implement") {
    assert.match(help, /one private attempt through the selected line's catalog-listed launcher, without grading or advancing checkpoints/);
    assert.match(help, /To use plain-doer, supply its installed launcher and dependencies in an authorized, pre-isolated environment/);
  } else {
    assert.equal(command, "run");
    assert.match(help, /Without any offline setup enabled, the command validates inputs but launches nothing\./);
  }
});

Then("help explains the v1 input and launcher requirements", function () {
  const help = this.result.stdout.replace(/\s+/g, " ");
  assert.match(help, /A compatible entry declares input "task-v1" or "task-request-v1" and a launcher path relative to the catalog directory\./);
});

Then("run help explains why the shipped example needs a trusted fixture configuration and does not grade", function () {
  const help = this.result.stdout.replace(/\s+/g, " ");
  assert.match(help, /For a fixture-only run, install the trusted substitute in a scratch copy first/);
  assert.match(help, /task-v1.*task-request-v1/);
  assert.match(help, /SCB_OFFLINE_EVALUATOR.*absolute path.*SCB_RUN_MODE=controlled-offline/);
  assert.match(help, /the shipped plain-doer launcher can start a remote worker and consume credits/);
  assert.match(help, /The separate controlled fixture mode does not use SCB grading/);
  assert.match(help, /the same pinned evaluator and scorer as scb evaluate/);
  assert.match(help, /Configuration does not sandbox or authorize either executable/);
  assert.match(help, /Read request\.json: version 1, attemptId, requirements .*write result\.json with version 1, the same attemptId.*relative snapshot and evidence directory paths/);
  assert.match(help, /Read submission\.json: version 1, catalogRevision, problem, checkpoint.*write evaluation\.json.*matching catalogRevision, problem and checkpoint/);
  assert.match(help, /install_fixture ac-3-line\.cjs plain-doer\.cjs/);
  assert.match(help, /install_fixture ac-3-evaluator\.cjs evaluate\.cjs/);
});

Then("neither run index was read", function () {
  for (const before of this.indexes) {
    const after = statSync(before.path);
    assert.equal(after.atimeMs, before.atimeMs, `Help read ${before.path}`);
    assert.equal(after.mtimeMs, before.mtimeMs, `Help modified ${before.path}`);
    assert.equal(after.ctimeMs, before.ctimeMs, `Help changed ${before.path}`);
  }
});

Then("run help distinguishes optional targets from hard limits and separate resource controls \\(SCB limits AC-1\\)", function () {
  const help = this.result.stdout.replace(/\s+/g, " ");
  assert.match(help, /positive whole decimal seconds/);
  assert.match(help, /Optional elapsed-time targets \(unset; 1–2000000\): SCB_RUN_TARGET_SECONDS, SCB_IMPLEMENTATION_TARGET_SECONDS, SCB_GRADING_TARGET_SECONDS/);
  assert.match(help, /Missing a target never stops or shortens work or changes a grade/);
  assert.match(help, /SCB_DOER_LIMIT_SECONDS doer node per checkpoint \(300; 1–86400\)/);
  assert.match(help, /SCB_GRADE_LIMIT_SECONDS evaluation and scoring together \(420; 1–86400\)/);
  assert.match(help, /SCB_DOER_OVERHEAD_SECONDS launcher allowance \(900; 900–3600\)/);
  assert.match(help, /SCB_GRADE_OVERHEAD_SECONDS grader allowance \(600; 600–3600\)/);
  assert.match(help, /SCB_RUN_LIMIT_SECONDS whole problem \(86400; 1–2000000\)/);
  assert.match(help, /No setting grants authorization.*provider lifetime.*cleanup access/);
});
