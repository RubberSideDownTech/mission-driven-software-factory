const { Given, When, Then, setDefaultTimeout } = require("@cucumber/cucumber");
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const { createHash } = require("node:crypto");
const { mkdtempSync, readFileSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { dirname, join } = require("node:path");

setDefaultTimeout(3 * 60 * 60 * 1000);

function json(file) {
  return JSON.parse(readFileSync(file, "utf8"));
}

function scb(root, ...args) {
  return execFileSync("scb", args, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] });
}

Given("a fresh devcontainer terminal with authorized Fabro access and an experiment budget", function () {
  assert.equal(process.env.SCB_COMMISSION, "approved", "Live check: obtain explicit authorization first");
  assert.equal(execFileSync("sh", ["-c", "command -v scb"], { encoding: "utf8" }).trim(), "/opt/scb-cli/scb");
  for (const key of ["SCB_ISOLATED_GRADER", "SCB_RUN_MODE", "SCBENCH_PROBLEMS_PATH", "DAYTONA_API_KEY"]) {
    assert.ok(!process.env[key], "Unexpected installation override: " + key);
  }
  this.root = mkdtempSync(join(tmpdir(), "commission-"));
  this.trial = join(this.root, "trial");
  console.log("Keep the private experiment at " + this.root + " before rebuilding");
});

When("I run scb doctor", function () {
  this.probes = scb(this.root, "doctor");
});

Then("the catalog, implementation launcher and isolated grading probes pass", function () {
  for (const name of ["cfgpipe catalog", "plain-doer and Fabro", "isolated grade and score"]) {
    assert.ok(this.probes.includes("OK " + name));
  }
});

When("I run scb run --problem cfgpipe --assembly-line plain-doer --output .\\/trial", function () {
  scb(this.root, "run", "--problem", "cfgpipe", "--assembly-line", "plain-doer", "--output", "./trial");
  this.index = json(join(this.trial, "problem-run.json"));
  assert.equal(this.index.status, "complete");
  assert.equal(this.index.results.length, 6);
});

Then("all six checkpoints have separate Daytona doers and script-only offline graders", function () {
  this.receipts = [];
  const workers = new Set();
  for (const [i, row] of this.index.results.entries()) {
    assert.equal(row.checkpoint, "checkpoint_" + (i + 1));
    assert.equal(row.attemptIds.length, 1);
    const attempt = join(this.trial, "attempts", row.attemptIds[0]);
    const doer = dirname(join(attempt, json(join(attempt, "attempt.json")).nativeEvidence.path));
    const grader = join(this.trial, row.checkpoint, "grader");
    for (const folder of [doer, grader]) {
      const receipt = json(join(folder, "fabro-release.json"));
      assert.equal(receipt.status, "succeeded");
      assert.ok(receipt.sandboxId);
      workers.add(receipt.sandboxId);
      const run = json(join(receipt.archive, "run.json"));
      const settings = run.spec.settings.run;
      assert.equal(settings.environment.provider, "daytona");
      assert.equal(settings.environment.id, folder === doer ? "plain-doer" : "scb-grader");
      assert.equal(settings.environment.network.mode, "block");
      assert.deepEqual(settings.environment.network.allow, []);
      assert.deepEqual(settings.environment.env, {});
      if (folder === grader) {
        assert.equal(settings.model.name, null);
        assert.match(run.spec.graph_source, /shape=parallelogram/);
      }
      this.receipts.push(receipt);
    }
  }
  assert.equal(workers.size, 12);
});

Then("the lab has a matching Fabro removal receipt and private dump for every worker", function () {
  for (const receipt of this.receipts) {
    assert.equal(receipt.removed, true);
    const run = json(join(receipt.archive, "run.json"));
    assert.equal(run.spec.run_id, receipt.runId);
    assert.equal(run.sandbox.instance.runtime.id, receipt.sandboxId);
    assert.deepEqual(json(join(receipt.archive, "release.json")), receipt);
  }
});

When("I run scb analyze --run .\\/trial --output .\\/analysis and repeat with a new destination", function () {
  for (const destination of ["./analysis", "./again"]) {
    scb(this.root, "analyze", "--run", "./trial", "--output", destination);
  }
});

Then("both reports agree with all six native grades, quality reports and archived submissions", function () {
  const report = readFileSync(join(this.root, "analysis/report.json"));
  assert.deepEqual(report, readFileSync(join(this.root, "again/report.json")));
  const parsed = JSON.parse(report);
  assert.equal(parsed.correctness.observedNormalCheckpoints, 6);
  for (const metric of ["astGrep", "verbosity", "erosion", "clone"]) {
    assert.equal(parsed.quality[metric].count, 6);
  }
  for (const row of this.index.results) {
    const checkpoint = parsed.checkpoints.find(c => c.checkpoint === row.checkpoint);
    assert.equal(checkpoint.verdict.selected, true);
    assert.deepEqual(checkpoint.verdict.data, json(join(this.trial, row.verdict)));
    const summary = json(join(this.trial, row.checkpoint, "grader/report.json")).summary;
    assert.equal(checkpoint.correctness.counts.strict.passed, summary.passed ?? 0);
    assert.equal(checkpoint.correctness.counts.strict.total, summary.total);
    assert.equal(checkpoint.qualityReport.path, row.checkpoint + "/grader/quality.json");
    assert.ok(json(join(this.trial, checkpoint.qualityReport.path)).files_scanned > 0);
    const digest = createHash("sha256").update(readFileSync(join(this.trial, row.submission))).digest("hex");
    assert.equal(readFileSync(join(this.trial, row.digest), "utf8").split(" ")[0], digest);
  }
});
