const assert = require("node:assert/strict");
const { appendFileSync, readFileSync } = require("node:fs");
const { join } = require("node:path");
const { Given, Then } = require("@cucumber/cucumber");

Given("the controlled workers encounter {string}", function (condition) {
  this.ac3Env.SCB_FABRO_DISPOSE = "1";
  const line = join(this.ac3Fixtures, "plain-doer.cjs");
  if (condition !== "diagnostic cleanup unconfirmed") {
    appendFileSync(line, `
const result = join(directory, "result.json");
const attempt = join(directory, "output/evidence/attempt.json");
writeFileSync(result, JSON.stringify({ ...JSON.parse(readFileSync(result)), status: "completed", reason: null }));
writeFileSync(attempt, JSON.stringify({ ...JSON.parse(readFileSync(attempt)), outcome: "completed" }));
process.exitCode = 0;
`);
  }
  if (!condition.match(/^(doer|diagnostic)/)) {
    appendFileSync(line, `
writeFileSync(join(directory, "output/evidence/fabro.json"), JSON.stringify({ runId: "line" }));
writeFileSync(join(directory, "output/evidence/fabro-release.json"), JSON.stringify({
  runId: "line", sandboxId: "worker1", status: "succeeded", removed: true,
}));
`);
  }
  const grader = this.ac3Env.SCB_ISOLATED_GRADER;
  if (condition === "installation failed") {
    appendFileSync(grader, `
writeFileSync(join(output, "startup.log"), "installation failed");
process.exit(23);
`);
  } else if (condition === "degraded AST-Grep scan") {
    appendFileSync(grader, 'writeFileSync(join(output, "quality.stderr.log"), "ast-grep returned non-zero");\n');
  } else if (condition === "missing verdict") {
    appendFileSync(grader, 'require("node:fs").unlinkSync(join(output, "evaluation.json"));\n');
  }
});

Then("the controller retains the attempt but selects no verdict because of {string}", function (condition) {
  const root = join(this.ac3Cwd, "trial");
  const read = file => readFileSync(join(root, file), "utf8");
  const { results, status } = JSON.parse(read("problem-run.json"));
  const row = results[0];
  assert.equal(status, "stopped");
  assert.equal(this.ac6Result.status, 1);
  assert.equal(row.verdict, null);
  assert.equal(row.submission, null);
  assert.equal(row.attemptIds.length, 1);
  assert.equal(read("attempts/" + row.attemptIds[0] + "/output/source/work.txt"), "available work\n");
  const roles = readFileSync(join(this.ac3Fixtures, "events"), "utf8").trim().split("\n").map(line => JSON.parse(line).role);
  const beforeGrade = /^(doer|diagnostic)/.test(condition);
  assert.deepEqual(roles, beforeGrade ? ["line"] : ["line", "grader"]);
  assert.equal(row.evaluation, beforeGrade ? "not_started" : "failed");
  if (!beforeGrade) {
    const measurement = JSON.parse(read("checkpoint_1/measurement.json"));
    assert.equal(measurement.checkpoint, row.checkpoint);
    assert.equal(measurement.graderAttempts.length, 1);
    const [attempt] = measurement.graderAttempts;
    assert.ok(attempt.runId);
    assert.equal(attempt.status, "failed");
    assert.ok(Number.isSafeInteger(attempt.elapsedMs) && attempt.elapsedMs >= 0);
    assert.equal(attempt.tokens, null);
    assert.equal(attempt.chargeUsd, null);
    assert.equal(measurement.quality, null);
  }
  const failure = {
    "installation failed": /Isolated grade or release failed: 23/,
    "missing verdict": /evaluation.json/,
    "degraded AST-Grep scan": /AST-Grep scan degraded/,
    "grader cleanup unconfirmed": /fabro-release.json/,
    "doer cleanup unconfirmed": /doer disposal unconfirmed/,
    "diagnostic cleanup unconfirmed": /doer disposal unconfirmed/,
  };
  assert.match(this.ac6Result.stderr, failure[condition]);
  if (condition === "installation failed") assert.equal(read("checkpoint_1/grader/startup.log"), condition);
});
