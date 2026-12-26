const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const { existsSync, readFileSync, readdirSync, renameSync, rmSync } = require("node:fs");
const { join } = require("node:path");
const { After, Given, Then } = require("@cucumber/cucumber");
const { validate, lifecycleCalls: callsFrom } = require("./fixture-calls.cjs");

const read = path => readFileSync(path, "utf8");
const readJson = path => JSON.parse(read(path));
const runId = "01ARZ3NDEKTSV4RRFFQ69G5FAV";
const registerSteps = ["initialize", "initialized", "register workflow"];
const createSteps = [...registerSteps, "create unstarted titled run"];
const preparationSteps = world => read(join(world.fixture, "rpc.log")).trim().split("\n");

After({ tags: "@plain-doer-ac-5" }, function () {
  if (this.root) rmSync(this.root, { recursive: true, force: true });
});

Given("the caller uses a UUID-named attempt directory", function () {
  const renamed = join(this.root, "0f115608-c5b4-4d7f-a090-46e041c7cac9");
  renameSync(this.attempt, renamed);
  this.attempt = renamed;
});

function expectPreStartEvidence(world) {
  world.launchEnv.PLAIN_DOER_FIXTURE_EXPECTED_EVIDENCE = join(world.attempt, "plain-doer-output", "evidence");
}

Given("the caller environment contains a synthetic OpenAI API key", function () {
  this.launchEnv.OPENAI_API_KEY = "fixture-not-a-real-key";
  expectPreStartEvidence(this);
});

Given("the controlled Fabro command refuses to start the run because subscription access is unavailable", function () {
  this.launchEnv.PLAIN_DOER_FIXTURE_BEHAVIOR = "refuses subscription at launch";
});

Given(/^the controlled Fabro preparation (returns an invalid version ID|returns malformed JSON|returns an invalid run ID|returns multiple runs|returns a mismatched version|returns an already running run|returns a duplicate reply)$/, function (reply) {
  this.preparationReply = reply;
  this.launchEnv.PLAIN_DOER_FIXTURE_BEHAVIOR = reply;
});

Given(/^only an unrelated smoke environment is registered and Fabro returns (the exact missing-environment error|the exact environment_not_found code|an unclassified not-found error|text that only mentions environment_not_found)$/, function (refusal) {
  this.launchEnv.PLAIN_DOER_FIXTURE_BEHAVIOR = refusal;
});

Given(/^the controlled pre-start inspection (.+)$/, function (observation) {
  this.launchEnv.PLAIN_DOER_FIXTURE_BEHAVIOR = observation;
  expectPreStartEvidence(this);
});

Then("the launcher starts only the explicitly titled run after recording its ID and inspecting its submitted configuration", function () {
  assert.deepEqual(preparationSteps(this), createSteps);
  const calls = callsFrom(this);
  assert.deepEqual(calls.slice(0, 3).map(({ action, args }) => [action, args]), [
    ["mcp", ["start", "--no-upgrade-check"]], ["inspect", ["--json", runId]], ["start", [runId]],
  ]);
  assert.ok(calls.slice(3).every(call => ["sandbox", "wait", "inspect", "artifact"].includes(call.action)));
  assert.ok(existsSync(join(this.fixture, "checked-run-id-before-start")));
  const result = readJson(join(this.attempt, "result.json"));
  assert.equal(read(join(this.attempt, result.evidence, "run-id")), `${runId}\n`);
  assert.doesNotMatch(read(join(this.attempt, result.evidence, "fabro-submitted.json")),
    /fixture-private-submitted-detail|fixture-not-a-real-key/);
  assert.match(this.launchHelp, /must already be registered on the Fabro server/);
  assert.match(this.launchHelp, /neither registers an environment\s+nor tries a substitute/);
});

Then(/^the staged configuration requests openai-codex\/gpt-6-sol at medium effort with no model fallbacks$/, function () {
  const config = join(this.fixture, "launched.toml");
  const parsed = spawnSync("bun", ["-e",
    "console.log(JSON.stringify(Bun.TOML.parse(await Bun.file(process.argv[1]).text())))",
    config,
  ], {
    cwd: this.root, env: { PATH: process.env.PATH ?? "" }, encoding: "utf8", timeout: 5_000,
  });
  assert.ifError(parsed.error);
  assert.equal(parsed.status, 0, parsed.stderr);
  assert.deepEqual(JSON.parse(parsed.stdout).run.model, {
    provider: "openai-codex",
    name: "gpt-6-sol",
    controls: { reasoning_effort: "medium" },
    fallbacks: {},
  });
});

Then("the launcher retains a matching failed result without retrying or exposing the authentication diagnostic", function () {
  const request = readJson(join(this.attempt, "request.json"));
  const resultPath = join(this.attempt, "result.json");
  const resultText = read(resultPath);
  const reason = "Fabro refused to start the run; verify subscription access and Fabro configuration";
  assert.deepEqual(JSON.parse(resultText), {
    version: 1,
    attemptId: request.attemptId,
    status: "failed",
    reason,
    snapshot: null,
    evidence: "plain-doer-output/evidence/",
  });
  assert.equal(this.result.status, 1, this.result.stderr);
  assert.equal(this.result.stdout, "");
  assert.equal(this.result.stderr, `${reason}: ${resultPath}\n`);
  const executionText = read(join(this.attempt, "plain-doer-output/evidence/execution.json"));
  const execution = JSON.parse(executionText);
  assert.equal(execution.runId, runId);
  assert.deepEqual(execution.commands, [
    { action: "mcp start", exitCode: 0, timedOut: false },
    { action: "inspect before start", exitCode: 0, timedOut: false },
    { action: "start", exitCode: 1, timedOut: false },
  ]);
  assert.deepEqual(callsFrom(this).map(call => call.action), ["mcp", "inspect", "start"]);
  assert.ok(!existsSync(join(this.fixture, "fixture-worker")));
  assert.deepEqual(readdirSync(this.launchEnv.TMPDIR), []);
  assert.doesNotMatch(resultText + executionText + this.result.stderr,
    /fixture-private-auth-diagnostic|fixture-not-a-real-key/);
});

function assertRejectedInspection(world, reason) {
  const request = readJson(join(world.attempt, "request.json"));
  const path = join(world.attempt, "result.json");
  const resultText = read(path);
  const evidence = "plain-doer-output/evidence/";
  assert.equal(world.result.status, 1, world.result.stderr);
  assert.equal(world.result.stdout, "");
  assert.equal(world.result.stderr, `${reason}: ${path}\n`);
  assert.deepEqual(JSON.parse(resultText), {
    version: 1, attemptId: request.attemptId, status: "failed", reason, snapshot: null, evidence,
  });
  assert.deepEqual(preparationSteps(world), createSteps);
  assert.deepEqual(callsFrom(world).map(({ action, args }) => [action, args]), [
    ["mcp", ["start", "--no-upgrade-check"]], ["inspect", ["--json", runId]],
  ]);
  assert.equal(read(join(world.attempt, evidence, "run-id")), `${runId}\n`);
  assert.ok(!existsSync(join(world.attempt, evidence, "fabro-submitted.json")));
  const executionText = read(join(world.attempt, evidence, "execution.json"));
  const execution = JSON.parse(executionText);
  assert.equal(execution.runId, runId);
  assert.deepEqual(execution.commands, [
    { action: "mcp start", exitCode: 0, timedOut: false },
    { action: "inspect before start", exitCode: 0, timedOut: false },
  ]);
  assert.ok(!existsSync(join(world.fixture, "fixture-worker")));
  assert.deepEqual(readdirSync(world.launchEnv.TMPDIR), []);
  assert.doesNotMatch(resultText + executionText + world.result.stderr, /fixture-private-submitted-detail/);
}

Then("the launcher retains the run ID and a matching failure without starting the run or exposing the inspection", function () {
  assertRejectedInspection(this, this.launchEnv.PLAIN_DOER_FIXTURE_BEHAVIOR === "changes the doer timeout"
    ? "Fabro did not confirm the staged workflow and time limits"
    : "Fabro did not confirm the submitted subscription configuration; verify subscription access and Fabro configuration");
});

Then("the launcher reports incompatible isolation for the dedicated registration and retains the run ID without starting", function () {
  assertRejectedInspection(this, "Fabro environment plain-doer did not confirm the required isolation settings; verify the dedicated registration and Fabro configuration");
});

Then(/^the launcher reports (the missing dedicated registration|a generic creation refusal) without selecting a substitute or starting a run$/, function (diagnosis) {
  const request = readJson(join(this.attempt, "request.json"));
  const path = join(this.attempt, "result.json");
  const resultText = read(path);
  const evidence = "plain-doer-output/evidence/";
  const reason = diagnosis === "the missing dedicated registration"
    ? "Fabro environment plain-doer is not registered; ask an operator to provision the dedicated environment"
    : "Fabro MCP refused to create the unstarted run; verify subscription access and Fabro configuration";
  assert.deepEqual(JSON.parse(resultText), {
    version: 1, attemptId: request.attemptId, status: "failed", reason, snapshot: null, evidence,
  });
  assert.equal(this.result.status, 1, this.result.stderr);
  assert.equal(this.result.stdout, "");
  assert.equal(this.result.stderr, `${reason}: ${path}\n`);
  assert.deepEqual(preparationSteps(this), createSteps);
  assert.deepEqual(callsFrom(this).map(({ action }) => action), ["mcp"]);
  const executionText = read(join(this.attempt, evidence, "execution.json"));
  const execution = JSON.parse(executionText);
  assert.equal(execution.runId, null);
  assert.deepEqual(execution.commands.map(command => command.action), ["mcp start"]);
  assert.ok(!existsSync(join(this.attempt, evidence, "run-id")));
  assert.ok(!existsSync(join(this.attempt, evidence, "fabro-submitted.json")));
  assert.ok(!existsSync(join(this.fixture, "fixture-worker")));
  assert.deepEqual(readdirSync(this.launchEnv.TMPDIR), []);
  assert.doesNotMatch(resultText + executionText + this.result.stderr, /fixture-private-preparation-diagnostic/);
});

Then("the launcher retains a matching preparation failure without starting a run or exposing the reply", { timeout: 35_000 }, function () {
  const request = readJson(join(this.attempt, "request.json"));
  const path = join(this.attempt, "result.json");
  const resultText = read(path);
  const reason = "Fabro MCP returned an invalid or ambiguous reply";
  const evidence = "plain-doer-output/evidence/";
  assert.equal(this.result.status, 1, this.result.stderr);
  assert.equal(this.result.stdout, "");
  assert.equal(this.result.stderr, `${reason}: ${path}\n`);
  assert.deepEqual(JSON.parse(resultText), {
    version: 1, attemptId: request.attemptId, status: "failed", reason, snapshot: null, evidence,
  });
  assert.deepEqual(callsFrom(this).map(call => call.action), ["mcp"]);
  assert.deepEqual(preparationSteps(this),
    this.preparationReply === "returns an invalid version ID" ? registerSteps : createSteps);
  const executionText = read(join(this.attempt, evidence, "execution.json"));
  const execution = JSON.parse(executionText);
  assert.equal(execution.runId, null);
  assert.deepEqual(execution.commands.map(command => command.action), ["mcp start"]);
  assert.equal(execution.commands[0].timedOut, false);
  assert.ok(!existsSync(join(this.attempt, evidence, "run-id")));
  assert.ok(!existsSync(join(this.fixture, "fixture-worker")));
  assert.deepEqual(readdirSync(this.launchEnv.TMPDIR), []);
  assert.doesNotMatch(resultText + executionText + this.result.stderr, /fixture-private-preparation-diagnostic/);

  const graph = join(this.fixture, "launched.fabro");
  validate(graph, this.root);
});
