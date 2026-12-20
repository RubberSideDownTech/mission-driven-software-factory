const assert = require("node:assert/strict");
const { existsSync, readFileSync, readdirSync, rmSync, statSync } = require("node:fs");
const { dirname, join } = require("node:path");
const { After, Given, Then, When } = require("@cucumber/cucumber");
const { validate, lifecycleCalls } = require("./fixture-calls.cjs");

const readJson = path => JSON.parse(readFileSync(path, "utf8"));

After({ tags: "@plain-doer-ac-3" }, function () {
  if (this.root) rmSync(this.root, { recursive: true, force: true });
});

Given(/^the controlled attempt (reports failure after sealing source|interrupts the local wait after (?:sealing source|the seal fails)|reports timeout after (?:sealing source|the seal fails)|fails the workflow|reports timeout before sealing source|does not finish waiting(?: after sealing source| after the seal fails| and reports a different sealed run)?|reports failure with invalid sealed source|completes with invalid sealed source)$/, function (behavior) {
  this.stopBehavior = behavior;
  this.launchEnv.PLAIN_DOER_FIXTURE_BEHAVIOR = behavior;
  if (behavior.startsWith("does not finish waiting")) this.launchEnv.PLAIN_DOER_WAIT_SECONDS = "3";
});

When("the controlled attempt's worker and command records are disposed of", { timeout: 35_000 }, function () {
  const graph = join(this.fixture, "launched.fabro");
  validate(graph, this.root);

  const calls = lifecycleCalls(this);
  const artifactExpected = this.stopBehavior.includes("after sealing") || this.stopBehavior.includes("invalid sealed");
  const sealExpected = artifactExpected || this.stopBehavior.endsWith("a different sealed run");
  assert.deepEqual(calls.map(call => call.action), [
    "mcp", "inspect", "start", "sandbox", "inspect", "sandbox", "sandbox", "wait", "inspect",
    ...(artifactExpected ? ["artifact"] : []),
  ]);
  assert.ok(calls.every(call => call.cwd === calls[0].cwd));
  assert.ok(calls[0].cwd.startsWith(`${this.launchEnv.TMPDIR}/`));
  assert.deepEqual(readdirSync(this.launchEnv.TMPDIR), []);
  assert.ok(existsSync(join(this.fixture, "fixture-worker", "source", "greet.sh")));
  assert.equal(existsSync(join(this.fixture, "fixture-worker", "plain-doer-source.v1")), sealExpected);
  if (this.stopBehavior.endsWith("after the seal fails")) {
    assert.match(readFileSync(join(this.fixture, "seal.log"), "utf8"), /Cannot encode the complete source tree/);
  }
  rmSync(this.fixture, { recursive: true });
  assert.ok(!existsSync(this.fixture));
});

Then(/^the caller can read a matching (failed|timed_out) result and retained execution evidence$/, function (status) {
  const request = readJson(join(this.attempt, "request.json"));
  const path = join(this.attempt, "result.json");
  const resultText = readFileSync(path, "utf8");
  const result = JSON.parse(resultText);
  assert.equal(this.result.status, 1, this.result.stdout + this.result.stderr);
  assert.equal(this.result.stdout, "");
  assert.equal(this.result.stderr, `${result.reason}: ${path}\n`);
  assert.deepEqual(Object.keys(result).sort(), ["attemptId", "evidence", "reason", "snapshot", "status", "version"]);
  assert.equal(result.version, 1);
  assert.equal(result.attemptId, request.attemptId);
  assert.equal(result.status, status);
  assert.match(result.reason, /\S/);
  assert.equal(result.evidence, "plain-doer-output/evidence/");

  const evidenceText = readFileSync(join(this.attempt, result.evidence, "execution.json"), "utf8");
  const evidence = JSON.parse(evidenceText);
  assert.equal(evidence.runId, "01ARZ3NDEKTSV4RRFFQ69G5FAV");
  assert.ok(evidence.elapsedMs >= 0);
  const watchdog = this.stopBehavior.startsWith("does not finish waiting");
  const signaledWait = this.stopBehavior.startsWith("interrupts the local wait");
  const completedWait = this.stopBehavior === "completes with invalid sealed source";
  assert.deepEqual(evidence.commands.find(command => command.action === "wait"), {
    action: "wait",
    exitCode: watchdog || signaledWait ? null : completedWait ? 0 : 1,
    timedOut: watchdog,
    ...(signaledWait ? { signal: "SIGKILL" } : {}),
  });
  if (watchdog) {
    assert.match(result.reason, /Fabro wait exceeded its controller time limit/);
  } else if (signaledWait) {
    assert.equal(result.reason, this.stopBehavior.endsWith("after the seal fails")
      ? "Fabro wait was interrupted by SIGKILL; no source snapshot collected because Fabro confirmed the final seal failed"
      : "Fabro wait was interrupted by SIGKILL");
  } else if (status === "timed_out") {
    assert.match(result.reason, /^Fabro reported a run timeout\b/);
  } else if (!completedWait) {
    assert.match(result.reason, /^Fabro reported an unsuccessful run\b/);
  }
  assert.doesNotMatch(resultText + evidenceText + this.result.stderr, /fixture-private-status-detail/);
  this.stoppedResult = result;
});

Then(/^the result reports that (diagnostic source was retained|the final seal failed|no final seal was confirmed|no terminal run was confirmed|the inspected run did not match|the source artifact was rejected)$/, function (outcome) {
  const { evidence, reason, snapshot } = this.stoppedResult;
  const output = join(this.attempt, dirname(evidence));
  if (outcome === "diagnostic source was retained") {
    assert.equal(snapshot, "plain-doer-output/source/");
    const retained = join(this.attempt, snapshot);
    assert.deepEqual(readdirSync(retained).sort(), ["docs", "fixture-result.bin", "greet.sh"]);
    assert.deepEqual(readFileSync(join(retained, "fixture-result.bin")), Buffer.from([0, 13, 255]));
    for (const file of ["greet.sh", "docs/notes.txt"]) {
      const original = join(this.attempt, "input/source", file);
      const collected = join(retained, file);
      assert.deepEqual(readFileSync(collected), readFileSync(original));
      assert.equal(statSync(collected).mode & 0o100, statSync(original).mode & 0o100);
    }
  } else {
    assert.equal(snapshot, null);
    assert.ok(!existsSync(join(output, "source")));
    assert.ok(!existsSync(join(output, "escaped")));
    const expected = {
      "the final seal failed": /; no source snapshot collected because Fabro confirmed the final seal failed$/,
      "no final seal was confirmed": /Fabro did not confirm a final seal/,
      "no terminal run was confirmed": /because no terminal run was confirmed/,
      "the inspected run did not match": /because no terminal run was confirmed: Fabro inspection did not identify the launched run/,
      "the source artifact was rejected": /source artifact is unavailable or invalid/,
    };
    assert.match(reason, expected[outcome]);
  }
});
