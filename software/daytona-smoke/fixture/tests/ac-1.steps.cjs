const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const { copyFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync,
  symlinkSync, writeFileSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join, resolve } = require("node:path");
const { After, Given, Then, When } = require("@cucumber/cucumber");

const fixture = resolve(__dirname, "..");
const expectedBytes = Buffer.from("hello\n");

function prepare(world) {
  assert.ok(process.getuid() > 0, "Run the smoke acceptance test as an unprivileged UID.");
  world.smokeRoot = mkdtempSync(join(tmpdir(), "daytona-transfer-"));
  const home = join(world.smokeRoot, "home");
  mkdirSync(home);
  world.smokeEnv = {
    HOME: home,
    PATH: process.env.PATH ?? "/usr/bin:/bin",
    FABRO_TELEMETRY: "off",
    TMPDIR: world.smokeRoot,
    BUN_RUNTIME_TRANSPILER_CACHE_PATH: "0",
  };
  const retrieval = join(world.smokeRoot, "retrieved");
  mkdirSync(retrieval);
  world.retrievedOutput = join(retrieval, "output.txt");
}

function invoke(world, executable, args, cwd, timeout, extraEnv = {}) {
  const result = spawnSync(executable, args, {
    cwd,
    env: { ...world.smokeEnv, ...extraEnv },
    encoding: "utf8",
    timeout,
    killSignal: "SIGKILL",
  });
  assert.ifError(result.error);
  assert.equal(result.signal, null);
  return result;
}

function success(result) {
  assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
}

function verify(world) {
  return invoke(world, "bun", ["-e",
    'import { verifySmokeOutput } from "./verify-output.ts"; verifySmokeOutput(process.env.SMOKE_OUTPUT);',
  ], fixture, 4000, { SMOKE_OUTPUT: world.retrievedOutput });
}

Given("only the transfer graph and workflow staged in a fresh local directory", function () {
  prepare(this);
  this.stagedFixture = join(this.smokeRoot, "staged");
  mkdirSync(this.stagedFixture);
  for (const name of ["transfer.fabro", "workflow.toml"]) {
    copyFileSync(join(fixture, name), join(this.stagedFixture, name));
  }
  assert.deepEqual(readdirSync(this.stagedFixture).sort(), ["transfer.fabro", "workflow.toml"]);
});

When("the operator validates the graph offline and executes its transfer stage locally", { timeout: 30000 }, function () {
  success(invoke(this, "fabro", ["validate", "--no-upgrade-check", "./transfer.fabro"],
    this.stagedFixture, 10000));

  const graph = readFileSync(join(this.stagedFixture, "transfer.fabro"), "utf8");
  const stages = [...graph.matchAll(/^\s*(\w+) \[shape=parallelogram, timeout="(\d+)s", max_retries=0, script="([^"]+)"\]$/gm)];
  assert.equal(stages.length, 1);
  const [, stage, seconds, script] = stages[0];
  assert.equal(stage, "transfer");
  assert.equal(seconds, "15");
  success(invoke(this, "/bin/sh", ["-c", script], this.stagedFixture, Number(seconds) * 1000));
});

When("copies the artifact into a separate retrieval directory", function () {
  copyFileSync(join(this.stagedFixture, "output.txt"), this.retrievedOutput);
});

Then("the stage has produced only output.txt containing hello followed by one LF", function () {
  assert.deepEqual(readdirSync(this.stagedFixture).sort(), ["output.txt", "transfer.fabro", "workflow.toml"]);
  assert.deepEqual(readFileSync(join(this.stagedFixture, "output.txt")), expectedBytes);
});

Then("the verifier accepts the retrieved copy", function () {
  success(verify(this));
});

Given("the expected retrieval path is {string}", function (condition) {
  prepare(this);
  switch (condition) {
    case "absent":
      break;
    case "a symlink to a valid file": {
      const target = join(this.smokeRoot, "valid-output.txt");
      writeFileSync(target, expectedBytes);
      symlinkSync(target, this.retrievedOutput);
      break;
    }
    case "a file with altered bytes":
      writeFileSync(this.retrievedOutput, "Hello\n");
      break;
    default:
      assert.fail(`Unknown retrieval condition: ${condition}`);
  }
});

When("the operator verifies that path", function () {
  this.smokeVerification = verify(this);
});

Then("the verifier rejects the result", function () {
  assert.equal(this.smokeVerification.status, 1, this.smokeVerification.stderr);
  assert.match(this.smokeVerification.stderr, /ENOENT|ELOOP|exactly hello followed by one LF/);
});

After({ tags: "@daytona_fixture_ac1" }, function () {
  if (this.smokeRoot) rmSync(this.smokeRoot, { recursive: true, force: true });
});
