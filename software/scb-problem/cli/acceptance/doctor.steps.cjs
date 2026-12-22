const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const { mkdtempSync, readdirSync, rmSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { dirname, join } = require("node:path");
const { Given, When, Then } = require("@cucumber/cucumber");

Given("a terminal without live SCB configuration", function () {
  this.terminal = { PATH: dirname(process.env.BUN_PATH || "/usr/local/bin/bun") };
});

Given("the live cfgpipe terminal", function () {
  assert.equal(process.env.SCB_RUN_MODE, "isolated");
  assert.ok(process.env.SCB_ISOLATED_GRADER);
  this.terminal = { ...process.env };
});

Given("an executable that exits successfully without grading", function () {
  this.terminal.SCB_ISOLATED_GRADER = "/usr/bin/true";
});

function invoke(world, args) {
  const root = mkdtempSync(join(tmpdir(), "doctor-check-"));
  try {
    const env = { ...world.terminal, TMPDIR: root, HOME: root, BUN_RUNTIME_TRANSPILER_CACHE_PATH: "0" };
    world.reply = spawnSync(join(__dirname, "../../scb"), ["doctor", ...args], {
      env, cwd: root, encoding: "utf8", timeout: 750000,
    });
    assert.ifError(world.reply.error);
    assert.deepEqual(readdirSync(root), []);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

When("I invoke doctor with {string}", function (arg) { invoke(this, [arg]); });
When("I invoke doctor with no arguments", function () { invoke(this, []); });

Then("doctor exits {int} without running probes", function (code) {
  assert.equal(this.reply.status, code);
  assert.doesNotMatch(this.reply.stdout + this.reply.stderr, /^(OK|FAIL) /m);
});

Then("doctor explains the isolated grade and its limits", function () {
  assert.match(this.reply.stdout, /Example: scb doctor/);
  assert.match(this.reply.stdout, /SCB_ISOLATED_GRADER/);
  assert.match(this.reply.stdout, /No doer or model call/);
});

Then("doctor reports all three blocked areas and exits 1", function () {
  assert.equal(this.reply.status, 1);
  for (const key of ["SCBENCH_PROBLEMS_PATH", "Fabro", "SCB_ISOLATED_GRADER"]) {
    assert.ok(this.reply.stderr.includes(key));
  }
  assert.equal(this.reply.stderr.match(/^FAIL /gm)?.length, 3);
});

Then("only the grader check fails and doctor exits 1", function () {
  assert.equal(this.reply.status, 1);
  assert.match(this.reply.stderr, /^FAIL isolated grade and score/m);
  assert.equal(this.reply.stderr.match(/^OK /gm)?.length, 2);
});

Then("doctor reports the catalog, launcher and grade probes passed", function () {
  assert.equal(this.reply.status, 0);
  assert.match(this.reply.stdout, /^OK cfgpipe catalog/m);
  assert.match(this.reply.stdout, /^OK plain-doer and Fabro/m);
  assert.match(this.reply.stdout, /^OK isolated grade and score/m);
});

Then("doctor names what still needs operator confirmation", function () {
  assert.match(this.reply.stdout, /subscription access, billing limits, isolation and cleanup/);
});
