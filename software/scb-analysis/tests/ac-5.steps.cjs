const assert = require("node:assert/strict");
const { readFileSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");
const { Given, Then } = require("@cucumber/cucumber");

Given("three quality reports with a real zero, a flagged line, and a failed AST-Grep scan", function () {
  for (const i of [1, 2, 3]) {
    const cp = "checkpoint_" + i;
    const dir = join(this.correctnessWorkspace, "trial", cp);
    const path = join(dir, "measurement.json");
    const measurement = JSON.parse(readFileSync(path));
    measurement.quality.report = cp + "/grader/quality.json";
    writeFileSync(path, JSON.stringify(measurement));
    const hits = i === 2 ? 1 : 0;
    writeFileSync(join(dir, "grader/quality.json"), JSON.stringify({
      total_loc: 4, files_scanned: 1, erosion: 0.5, clone_loc: 1, ast_grep_flagged_loc: hits,
      verbosity_flagged_loc: hits + 1, verbosity: (hits + 1) / 4,
    }));
    writeFileSync(join(dir, "grader/quality.stderr.log"), i === 3 ? "warning: ast-grep returned non-zero" : "");
  }
});

Then("AST-Grep and verbosity exclude the failed scan but include the real zero", function () {
  const report = JSON.parse(readFileSync(join(this.correctnessWorkspace, "analysis/report.json")));
  this.qualitySummary = report.quality;
  assert.deepEqual(report.quality.astGrep, { mean: 0.125, count: 2 });
  assert.deepEqual(report.quality.verbosity, { mean: 0.375, count: 2 });
  assert.equal(report.checkpoints[0].quality.astGrep, 0);
  assert.equal(report.checkpoints[2].quality.astGrep, null);
  assert.equal(report.checkpoints[2].quality.verbosity, null);
  assert.match(report.checkpoints[2].quality.unavailable, /AST-Grep/);
});

Then("clone and erosion measurements remain available for all three grades", function () {
  assert.deepEqual(this.qualitySummary.clone, { mean: 0.25, count: 3 });
  assert.deepEqual(this.qualitySummary.erosion, { mean: 0.5, count: 3 });
});

Given("the first checkpoint links to the second checkpoint's measurement", function () {
  const path = join(this.correctnessWorkspace, "trial/problem-run.json");
  const index = JSON.parse(readFileSync(path));
  const row = name => index.results.find(entry => entry.checkpoint === name);
  row("checkpoint_1").evidence = row("checkpoint_2").evidence;
  writeFileSync(path, JSON.stringify(index));
});

Then("the first checkpoint keeps its verdict and the linked evidence but has no quality or grading totals", function () {
  const report = JSON.parse(readFileSync(join(this.correctnessWorkspace, "analysis/report.json")));
  const [first, second] = report.checkpoints;
  assert.equal(first.correctness.kind, "normal");
  assert.equal(first.correctness.counts.strict.passed, 2);
  assert.equal(first.measurement.data.checkpoint, "checkpoint_2");
  assert.deepEqual(first.qualityReport, second.qualityReport);
  assert.equal(first.qualityReport.data.ast_grep_flagged_loc, 1);
  assert.equal(report.usage.grading.checkpoints[0].totals, null);
  assert.match(report.usage.grading.checkpoints[0].unavailable, /mismatch/i);
  assert.match(first.quality.unavailable ?? "", /mismatch/i);
  for (const key of ["erosion", "verbosity", "astGrep", "clone"]) assert.equal(first.quality[key], null);
  assert.equal(second.quality.astGrep, 0.25);
  this.qualitySummary = report.quality;
});

Then("only the correctly attributed quality values contribute to the means", function () {
  assert.deepEqual(this.qualitySummary.astGrep, { mean: 0.25, count: 1 });
  assert.deepEqual(this.qualitySummary.verbosity, { mean: 0.5, count: 1 });
  assert.deepEqual(this.qualitySummary.clone, { mean: 0.25, count: 2 });
  assert.deepEqual(this.qualitySummary.erosion, { mean: 0.5, count: 2 });
});
