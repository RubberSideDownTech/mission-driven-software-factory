const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const { appendFileSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const { After, Given, When, Then } = require("@cucumber/cucumber");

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

Given("a controlled evaluator that stalls during {string} after writing its guard audit and test report", function (stage) {
  this.deadlineRoot = mkdtempSync(join(tmpdir(), "scb-grading-stop-"));
  writeFileSync(join(this.deadlineRoot, "evaluation.ts"), `
    import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
    import { retainEvaluation } from ${JSON.stringify(join(__dirname, "../cli/evaluate.ts"))};
    const work = mkdtempSync("scb-evaluate-");
    const audit = work + "/uv-guard.jsonl";
    const native = work + "/eval";
    mkdirSync("grade");
    mkdirSync(native + "/evaluation", { recursive: true });
    writeFileSync(audit, "launch records");
    writeFileSync(native + "/evaluation/report.json", "observed tests");
    const stall = () => Bun.sleepSync(10000);
    if (${stage === "native evaluation"}) stall();
    writeFileSync(native + "/evaluation.json", "unverified verdict");
    if (${stage === "environment verification"}) retainEvaluation(native, "grade", { audit, verify: stall });
    if (${stage === "incomplete audit copy"}) {
      writeFileSync("grade/uv-guard.jsonl", "launch");
      stall();
    }
    if (${stage === "incomplete rejected copy" || stage === "incomplete verified copy"}) {
      const destination = ${stage === "incomplete rejected copy"} ? "grade/diagnostics" : "grade";
      mkdirSync(destination, { recursive: true });
      writeFileSync("grade/uv-guard.jsonl", "launch records");
      writeFileSync(destination + "/report.json", "observed tests");
      writeFileSync(destination + "/evaluation.json", "unverified");
      stall();
    }
    try {
      retainEvaluation(native, "grade", { audit, verify() { throw new Error("rejected"); } });
    } catch {
      stall();
    }
  `);
});

When("the grading supervisor enforces the deadline and the analyst receives the incomplete package", function () {
  execFileSync("bun", ["-e", `
    import assert from "node:assert/strict";
    import { mkdirSync, writeFileSync } from "node:fs";
    import { runEvaluation } from "./worker.ts";
    import { collectResult, restoreGrade, writeGrade } from "./result.ts";
    const root = process.argv.at(-1);
    const result = await runEvaluation(1, [process.execPath, "evaluation.ts"], root, { TMPDIR: root });
    assert.equal(result.deadlineFired, true);
    writeFileSync(root + "/grade/worker-time.json", JSON.stringify(result));
    writeGrade(root, root + "/grade", "incomplete");
    const data = collectResult(root, () => {});
    mkdirSync(root + "/received");
    assert.throws(() => restoreGrade(data, root + "/received"), /evaluation and scoring deadline/);
  `, this.deadlineRoot], { cwd: __dirname, timeout: 4000, env: { PATH: process.env.PATH, HOME: this.deadlineRoot } });
});

Then("the audit and test report survive as diagnostics without a selected verdict", function () {
  const output = join(this.deadlineRoot, "received");
  for (const path of ["evaluation.json", "report.json", "incomplete/evaluation.json", "incomplete/report.json"]) {
    assert.equal(existsSync(join(output, path)), false);
  }
  assert.equal(readFileSync(join(output, "incomplete/uv-guard.jsonl"), "utf8"), "launch records");
  assert.equal(readFileSync(join(output, "incomplete/diagnostics/report.json"), "utf8"), "observed tests");
});

Then("the diagnostic native verdict is {string}", function (state) {
  const file = join(this.deadlineRoot, "received/incomplete/diagnostics/evaluation.json");
  if (state === "retained") assert.equal(readFileSync(file, "utf8"), "unverified verdict");
  else assert.equal(existsSync(file), false);
});

After("@lab-ac-13", function () {
  if (this.deadlineRoot) rmSync(this.deadlineRoot, { recursive: true, force: true });
});
