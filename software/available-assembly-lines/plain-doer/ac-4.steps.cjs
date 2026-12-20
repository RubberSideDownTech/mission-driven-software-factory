const assert = require("node:assert/strict");
const { spawn, spawnSync } = require("node:child_process");
const { createHash } = require("node:crypto");
const { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } = require("node:fs");
const { setTimeout: delay } = require("node:timers/promises");
const { isAbsolute, join, relative, resolve, sep } = require("node:path");
const { After, Given, Then, When } = require("@cucumber/cucumber");

const json = path => JSON.parse(readFileSync(path, "utf8"));
const digest = path => createHash("sha256").update(readFileSync(path)).digest("hex");
const missingModel = { provider: null, model: null, effort: null };
const missingTokens = { input: null, output: null, cached: null, reasoning: null };
const fabroId = "01ARZ3NDEKTSV4RRFFQ69G5FAV";
const effectivePrefix = "Goal: Implement one supplied task\nRun ID: petri\n\n\n";

function linked(world, path) {
  assert.equal(typeof path, "string");
  assert.ok(!isAbsolute(path));
  const target = resolve(world.evidence, path);
  const fromPackage = relative(world.package, target);
  assert.ok(fromPackage && fromPackage !== ".." && !fromPackage.startsWith(`..${sep}`));
  return target;
}

const { validate } = require("./fixture-calls.cjs");

After({ tags: "@plain-doer-ac-4" }, function () {
  if (this.root) rmSync(this.root, { recursive: true, force: true });
});

Given("the controlled command supplies execution observations and unsafe diagnostic text", function () {
  this.launchEnv.PLAIN_DOER_FIXTURE_EVIDENCE = "1";
  this.launchEnv.PLAIN_DOER_FIXTURE_EXPECTED_EVIDENCE = join(this.attempt, "plain-doer-output", "evidence");
});

Given("the controlled session reports two trailing newlines and calls shell_command but not update_plan", function () {
  this.launchEnv.PLAIN_DOER_FIXTURE_EVIDENCE_VARIANT = "1";
  this.evidenceVariant = true;
});

Given("a valid doer session precedes an event exceeding the output limit", function () {
  this.launchEnv.PLAIN_DOER_FIXTURE_OVERSIZED = "1";
  this.oversized = true;
});

function expectedCalls(world) {
  return world.evidenceVariant ? ["read_file", "shell", "shell_command"] : ["read_file", "shell"];
}

Given("Fabro refuses this evidence attempt before allocating a run", function () {
  this.refusal = true;
  this.launchEnv.PLAIN_DOER_FIXTURE_BEHAVIOR = "refuses to allocate a run";
});

async function waitFor(condition, timeoutMs) {
  const deadline = performance.now() + timeoutMs;
  while (!condition() && performance.now() < deadline) await delay(20);
  return condition();
}

function journalRecords(path) {
  if (!existsSync(path)) return [];
  return readFileSync(path, "utf8").split("\n").slice(0, -1).map(JSON.parse);
}

function activeUsage(event) {
  return event.event === "run_inspected" && event.status === "running" && event.tokens.input === 123;
}

async function interruptAtWait(executable, args, cwd, env, fixture, journal) {
  const reachedWait = join(fixture, "controller-wait-entered");
  const releaseWait = join(fixture, "controller-wait-release");
  const finishedWait = join(fixture, "controller-wait-finished");
  const child = spawn(executable, args, { cwd, env, stdio: ["ignore", "pipe", "pipe"] });
  let stdout = "";
  let stderr = "";
  let spawnError;
  let result;
  child.stdout.setEncoding("utf8").on("data", text => { stdout += text; });
  child.stderr.setEncoding("utf8").on("data", text => { stderr += text; });
  child.once("error", error => { spawnError = error; });
  child.once("close", (status, signal) => { result = { status, signal, stdout, stderr }; });

  try {
    const observationsRetained = () => {
      const events = journalRecords(journal);
      return events.some(activeUsage) && events.some(event =>
        event.event === "runtime_events_projected" && event.effectivePrompt !== null);
    };
    await waitFor(() => observationsRetained() || result !== undefined, 12_000);
    assert.ifError(spawnError);
    assert.ok(existsSync(reachedWait), `controlled Fabro did not reach wait: ${stderr}`);
    assert.equal(result, undefined, "launcher exited before the test interrupted it");
    assert.ok(observationsRetained(), "doer observations were not retained while the workflow was waiting");
    assert.ok(child.kill("SIGKILL"), "could not interrupt the launcher child");
  } finally {
    if (result === undefined && !child.killed) child.kill("SIGKILL");
    writeFileSync(releaseWait, "", { flag: "wx", mode: 0o600 });
    assert.ok(await waitFor(() => result !== undefined, 5_000), "launcher did not close");
    if (existsSync(reachedWait)) {
      assert.ok(await waitFor(() => existsSync(finishedWait), 5_000), "controlled Fabro wait did not finish");
    }
  }
  return result;
}

Given("the controller is interrupted while waiting after the worker reports doer observations", function () {
  this.launchEnv.PLAIN_DOER_FIXTURE_INTERRUPT_CONTROLLER = "1";
  const journal = join(this.attempt, "plain-doer-output", "evidence", "execution.jsonl");
  this.runAttemptChild = (executable, args, cwd, env) =>
    interruptAtWait(executable, args, cwd, env, this.fixture, journal);
});

Then("after worker disposal the caller can relocate and read the screened session, prompt, tools, usage and diagnostics without a final result", { timeout: 35_000 }, function () {
  assert.equal(this.result.signal, "SIGKILL");
  assert.equal(this.result.status, null);
  assert.ok(!existsSync(join(this.attempt, "result.json")));
  const relocated = join(this.root, "interrupted");
  cpSync(join(this.attempt, "plain-doer-output"), relocated, { recursive: true });
  validate(join(relocated, "evidence", "task.fabro"), this.root);
  rmSync(this.attempt, { recursive: true });
  rmSync(this.fixture, { recursive: true });
  const evidence = join(relocated, "evidence");
  assert.ok(!existsSync(join(evidence, "attempt.json")));
  const text = readFileSync(join(evidence, "execution.jsonl"), "utf8");
  const events = text.trimEnd().split("\n").map(JSON.parse);
  assert.equal(events[0].event, "attempt_started");
  assert.match(events[0].runId, /^[0-9a-f-]{36}$/u);
  assert.ok(events.some(event => event.event === "fabro_run_identified" && event.runId === fabroId));
  assert.ok(events.some(event => event.event === "run_inspected"
    && event.status === "running" && event.workerProvider === "daytona"));
  const refused = events.findIndex(event => event.event === "command_finished"
    && event.action === "sandbox cp" && event.exitCode === 1
    && event.diagnostic === "command_exited_unsuccessfully");
  assert.ok(refused >= 0);
  assert.ok(events.slice(refused + 1).some(event => event.event === "upload_retry"
    && event.diagnostic === "first_chunk_copy_refused"));
  const waitStart = events.findIndex(event => event.event === "command_started" && event.action === "wait");
  assert.ok(waitStart >= 0);
  assert.ok(!events.some(event => event.event === "command_finished" && event.action === "wait"));
  assert.ok(!events.some(event => event.event === "attempt_finished"));
  const duringWait = events.slice(waitStart + 1);
  assert.deepEqual(duringWait.find(activeUsage)?.tokens, { input: 123, output: 45, cached: 0, reasoning: null });
  const runtime = duringWait.find(event => event.event === "runtime_events_projected");
  assert.ok(runtime?.effectivePrompt);
  assert.deepEqual(runtime.observed, { provider: "openai", model: "gpt-6.2-astra", effort: null });
  assert.deepEqual(runtime.tools, ["read_file", "shell"]);
  assert.deepEqual(runtime.offeredTools, ["read_file", "shell", "shell_command"]);
  assert.equal(runtime.requestedEffort, "medium");
  const effective = join(evidence, runtime.effectivePrompt.path);
  const effectiveText = readFileSync(effective, "utf8");
  assert.equal(digest(effective), runtime.effectivePrompt.sha256);
  assert.equal(effectiveText, effectivePrefix + readFileSync(join(evidence, "authored-prompt.txt"), "utf8") + "\n");
  assert.doesNotMatch(text + effectiveText + this.result.stdout + this.result.stderr,
    /fixture-unsafe-credential|fixture-private-status-detail|fixture-unverified-model/);
});

When("the caller relocates the evidence package after worker disposal", { timeout: 65_000 }, function () {
  const result = json(join(this.attempt, "result.json"));
  this.request = json(join(this.attempt, "request.json"));
  this.graph = readFileSync(join(this.fixture, "launched.fabro"));
  this.config = readFileSync(join(this.fixture, "launched.toml"));
  const catalog = json(join(this.root, "catalog.json"));
  const template = join(this.root, catalog["plain-doer"].graph);
  assert.equal(catalog["plain-doer"].launcher, "plain-doer/launch");
  assert.equal(catalog["plain-doer"].input, "task-v1");
  validate(template, this.root);
  this.package = join(this.root, "relocated", "attempt");
  mkdirSync(this.package, { recursive: true });
  cpSync(join(this.attempt, "result.json"), join(this.package, "result.json"));
  cpSync(join(this.attempt, "plain-doer-output"), join(this.package, "plain-doer-output"), { recursive: true });
  rmSync(this.attempt, { recursive: true });
  rmSync(this.fixture, { recursive: true });
  assert.ok(!existsSync(this.attempt) && !existsSync(this.fixture));
  assert.ok(!existsSync(join(this.package, "input")));
  this.evidence = resolve(this.package, result.evidence);
  assert.equal(relative(this.package, this.evidence), join("plain-doer-output", "evidence"));
  validate(join(this.evidence, "task.fabro"), this.root);
});

Then(/^the retained common attempt identifies the (completed|failed|timed_out) outcome, inputs and available source$/, function (outcome) {
  const result = json(join(this.package, "result.json"));
  const attempt = json(join(this.evidence, "attempt.json"));
  assert.equal(this.result.status, outcome === "completed" ? 0 : 1);
  assert.equal(attempt.attemptId, result.attemptId);
  assert.equal(attempt.attemptId, this.request.attemptId);
  assert.match(attempt.runId, /^[0-9a-f-]{36}$/u);
  assert.notEqual(attempt.runId, fabroId);
  assert.equal(attempt.outcome, outcome);
  assert.equal(result.status, outcome);
  assert.equal(attempt.reason, result.reason);
  assert.ok(Number.isSafeInteger(attempt.elapsedMs) && attempt.elapsedMs >= 0);
  assert.deepEqual(attempt.requested, {
    provider: "openai-codex", model: "gpt-6-sol", effort: "medium",
  });
  assert.deepEqual(attempt.observed, outcome === "completed" || this.oversized
    ? { provider: "openai", model: "gpt-6.2-astra", effort: null } : missingModel);
  assert.equal(attempt.billingBasis, null);
  assert.equal(attempt.chargeUsd, null);
  assert.deepEqual(attempt.tokens, outcome === "completed"
    ? { input: 123, output: 45, cached: 0, reasoning: null }
    : missingTokens);
  assert.equal(readFileSync(linked(this, attempt.inputs.requirements), "utf8"),
    "Extend or create a greeting program that greets every name in the supplied data.\n");
  assert.equal(readFileSync(join(linked(this, attempt.inputs.assets), "data/names 'and friends'.txt"), "utf8"),
    "Ada\nGrace\n");
  if (this.request.startingFiles === null) {
    assert.equal(attempt.startingFiles, null);
  } else {
    const tree = linked(this, attempt.startingFiles);
    assert.equal(readFileSync(join(tree, "greet.sh"), "utf8"), "#!/bin/sh\nprintf 'Hello!\\n'\n");
    assert.equal(statSync(join(tree, "greet.sh")).mode & 0o100, 0o100);
    assert.equal(readFileSync(join(tree, "docs/notes.txt"), "utf8"), "Preserve this supporting file.\n");
  }
  if (outcome === "completed") {
    const source = linked(this, attempt.snapshot);
    assert.equal(source, resolve(this.package, result.snapshot));
    assert.deepEqual(readdirSync(source).sort(), ["docs", "fixture-result.bin", "greet.sh"]);
  } else {
    assert.equal(attempt.snapshot, null);
    assert.equal(result.snapshot, null);
  }
  const config = json(linked(this, attempt.configuration));
  assert.deepEqual(config.requested, attempt.requested);
  assert.deepEqual(config.environment, { id: "plain-doer", provider: "daytona", network: "block" });
  assert.deepEqual(config.observedWorkerTools, outcome === "completed" || this.oversized ? expectedCalls(this) : null);
  assert.deepEqual(config.observedWorkerEnvironment, this.refusal ? null : { provider: "daytona" });
  assert.equal(config.controller.bunVersion, "1.4.5");
  assert.ok(config.controller.tools.includes("fabro"));
  assert.equal(config.limits.waitMs, outcome === "timed_out" ? 3000 : 15000);
  assert.equal(config.limits.uploadMs, 150000);
  assert.equal(config.limits.runtimeEvidenceMs, 5000);
  this.retainedAttempt = attempt;
  this.retainedConfiguration = config;
});

Then("its linked Fabro record identifies the workflow, configuration and what Fabro reported", function () {
  const { nativeEvidence } = this.retainedAttempt;
  assert.equal(nativeEvidence.harness, "fabro");
  const native = json(linked(this, nativeEvidence.path));
  assert.equal(native.runId, this.refusal ? null : fabroId);
  assert.equal(native.version, "fabro 0.423.0-nightly.0 (526d61b 2026-11-20)");
  for (const file of [native.workflow, native.config, native.authoredPrompt, native.inputArchive]) {
    assert.equal(digest(linked(this, file.path)), file.sha256);
  }
  assert.deepEqual(readFileSync(linked(this, native.workflow.path)), this.graph);
  assert.deepEqual(readFileSync(linked(this, native.config.path)), this.config);
  const literal = this.graph.toString("utf8").match(/^\s*doer \[.*?\bprompt=("(?:[^"\\]|\\.)*")/mu)?.[1];
  assert.ok(literal);
  assert.equal(readFileSync(linked(this, native.authoredPrompt.path), "utf8"), JSON.parse(literal));
  assert.equal(native.nativeLogs, null);
  if (this.refusal) {
    assert.equal(native.submittedConfiguration, null);
  } else {
    const submittedPath = linked(this, native.submittedConfiguration.path);
    assert.equal(native.submittedConfiguration.path, "fabro-submitted.json");
    assert.equal(digest(submittedPath), native.submittedConfiguration.sha256);
    const submitted = json(submittedPath);
    assert.equal(submitted.runId, native.runId);
    assert.equal(submitted.target, "none");
    assert.equal(submitted.model.reasoningEffort, "medium");
    assert.deepEqual(submitted.environment.network, { mode: "block", allow: [] });
  }
  this.retainedNative = native;
  const listed = spawnSync("/usr/bin/tar", ["-tf", linked(this, native.inputArchive.path)], {
    cwd: this.package, env: { PATH: "/usr/bin:/bin" }, encoding: "utf8", timeout: 5_000,
  });
  assert.ifError(listed.error);
  assert.equal(listed.status, 0, listed.stderr);
  const expected = [".plain-doer/", ".plain-doer/task.md", "assets/", "assets/data/",
    "assets/data/names 'and friends'.txt", "source/"];
  if (this.request.startingFiles !== null) expected.push("source/docs/", "source/docs/notes.txt", "source/greet.sh");
  assert.deepEqual(listed.stdout.trimEnd().split("\n").sort(), expected.sort());
  if (this.refusal) {
    assert.equal(native.inspection, null);
  } else if (this.retainedAttempt.outcome === "completed") {
    assert.equal(native.inspection.status, "succeeded");
    assert.equal(native.inspection.stages.seal, "succeeded");
    assert.deepEqual(native.inspection.timing, { wallMs: 101, inferenceMs: 0, toolMs: 9, activeMs: null });
    assert.equal(native.inspection.cacheWriteTokens, 6);
  } else {
    assert.equal(native.inspection.status, this.retainedAttempt.outcome === "timed_out" ? "running" : "failed");
    assert.equal(native.inspection.timing.wallMs, null);
  }
});

Then("the package distinguishes screened runtime observations from unavailable or rejected observations", function () {
  const native = this.retainedNative;
  const outcome = this.retainedAttempt.outcome;
  const journal = readFileSync(linked(this, this.retainedAttempt.execution), "utf8")
    .trim().split("\n").map(JSON.parse);
  const reads = journal.filter(event => event.event === "command_finished" && event.action === "events");
  assert.equal(reads.length, 1);
  if (this.oversized) {
    assert.equal(reads[0].diagnostic, "command_output_limit_exceeded");
  } else {
    assert.equal(reads[0].exitCode, outcome === "timed_out" ? 1 : 0);
    assert.equal(reads[0].diagnostic, outcome === "timed_out" ? "command_exited_unsuccessfully" : null);
  }
  const projection = journal.find(event => event.event === "runtime_events_projected");
  if (outcome === "completed" || this.oversized) {
    const authored = linked(this, native.authoredPrompt.path);
    const effective = linked(this, native.effectivePrompt.path);
    assert.notEqual(effective, authored);
    assert.equal(digest(effective), native.effectivePrompt.sha256);
    assert.notEqual(native.effectivePrompt.sha256, native.authoredPrompt.sha256);
    const trailingNewlines = this.evidenceVariant ? "\n\n" : "\n";
    assert.deepEqual(readFileSync(effective),
      Buffer.concat([Buffer.from(effectivePrefix), readFileSync(authored), Buffer.from(trailingNewlines)]));
    assert.deepEqual(projection.effectivePrompt, native.effectivePrompt);
    assert.deepEqual(projection.observed, this.retainedAttempt.observed);
    assert.deepEqual(projection.tools, expectedCalls(this));
  } else {
    assert.equal(native.effectivePrompt, null);
    assert.ok(!existsSync(join(this.evidence, "effective-prompt.txt")));
    if (outcome === "timed_out") {
      assert.equal(projection, undefined);
    } else {
      assert.equal(projection.effectivePrompt, null);
      assert.deepEqual(projection.observed, missingModel);
      assert.equal(projection.tools, null);
    }
  }
});

Then("the evidence distinguishes offered tools from calls and requested effort from observed effort", function () {
  const attempt = this.retainedAttempt;
  const config = this.retainedConfiguration;
  const records = journalRecords(linked(this, attempt.execution));
  const projection = records.find(event => event.event === "runtime_events_projected");
  assert.equal(attempt.observed.effort, null);
  assert.equal(attempt.requested.effort, "medium");
  const observed = attempt.outcome === "completed" || this.oversized;
  assert.equal(this.retainedNative.plannedRouteEffort, observed ? "medium" : null);
  if (observed) {
    const offered = ["read_file", "shell", "shell_command"];
    if (this.evidenceVariant) offered.push("update_plan");
    assert.deepEqual(config.offeredWorkerTools, offered);
    assert.deepEqual(config.observedWorkerTools, expectedCalls(this));
    assert.deepEqual(projection.offeredTools, config.offeredWorkerTools);
    assert.equal(projection.requestedEffort, "medium");
    assert.equal(attempt.requested.effort, projection.requestedEffort);
  } else {
    assert.equal(config.offeredWorkerTools, null);
    if (attempt.outcome === "failed") {
      assert.equal(projection.offeredTools, null);
      assert.equal(projection.requestedEffort, null);
    }
  }
});

Then("execution evidence starts before the workflow runs and excludes unsafe diagnostics", function () {
  const path = linked(this, this.retainedAttempt.execution);
  const events = readFileSync(path, "utf8").trim().split("\n").map(line => JSON.parse(line));
  assert.equal(events[0].event, "attempt_started");
  assert.equal(events[0].runId, this.retainedAttempt.runId);
  const retained = events.findIndex(event => event.event === "workflow_retained");
  const preparation = events.findIndex(event => event.event === "command_started" && event.action === "mcp start");
  assert.ok(retained >= 0 && retained < preparation);
  assert.ok(events.some(event => event.event === "command_finished" && event.action === "mcp start"));
  if (this.refusal) {
    assert.ok(!events.some(event => ["inspect before start", "start", "events"].includes(event.action)));
    assert.ok(events.some(event => event.event === "operation_rejected" && event.action === "mcp start"
      && /^Fabro MCP refused to create the unstarted run\b/.test(event.diagnostic)));
  } else {
    const submitted = events.findIndex(event => event.event === "submitted_configuration_retained");
    const started = events.findIndex(event => event.event === "command_started" && event.action === "start");
    assert.ok(preparation < submitted && submitted < started);
    const start = events.find(event => event.event === "command_finished" && event.action === "start");
    assert.equal(start.exitCode, 0);
    assert.equal(start.diagnostic, null);
  }
  assert.equal(events.at(-1).event, "attempt_finished");
  assert.equal(events.at(-1).outcome, this.retainedAttempt.outcome);
  if (this.retainedAttempt.outcome === "timed_out") {
    const wait = events.find(event => event.event === "command_finished" && event.action === "wait");
    assert.equal(wait.diagnostic, "command_deadline_exceeded");
    assert.equal(wait.timedOut, true);
    assert.equal(wait.exitCode, null);
  }
  const evidenceText = readdirSync(this.evidence, { recursive: true, withFileTypes: true })
    .filter(entry => entry.isFile())
    .map(entry => readFileSync(join(entry.parentPath, entry.name), "utf8")).join("\n");
  assert.doesNotMatch(evidenceText + this.result.stdout + this.result.stderr,
    /fixture-unsafe-credential|fixture-private-status-detail|fixture-unverified-model/);
});
