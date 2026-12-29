const assert = require("node:assert/strict");
const { readFileSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");
const { Given, Then } = require("@cucumber/cucumber");

Given("each quality report covers four lines with one clone line and these measurements:", function (table) {
  for (const row of table.hashes()) {
    const cp = "checkpoint_" + row.checkpoint;
    const dir = join(this.correctnessWorkspace, "trial", cp);
    const path = join(dir, "measurement.json");
    const measurement = JSON.parse(readFileSync(path));
    measurement.quality.report = cp + "/grader/quality.json";
    writeFileSync(path, JSON.stringify(measurement));
    const hits = Number(row["AST-Grep flagged lines"]);
    const flagged = Number(row["verbosity flagged lines"]);
    assert.ok(["valid", "failed"].includes(row.scan));
    writeFileSync(join(dir, "grader/quality.json"), JSON.stringify({
      total_loc: 4, files_scanned: 1, erosion: Number(row.erosion), clone_loc: 1, ast_grep_flagged_loc: hits,
      verbosity_flagged_loc: flagged, verbosity: flagged / 4,
    }));
    writeFileSync(join(dir, "grader/quality.stderr.log"), row.scan === "failed" ? "warning: ast-grep returned non-zero" : "");
  }
});

Then("only checkpoint three lacks AST-Grep and verbosity because its scan failed", function () {
  const values = this.correctnessReport.checkpoints.map(row => row.quality);
  assert.deepEqual(values.map(q => q.astGrep), [0, 0.25, null]);
  assert.deepEqual(values.map(q => q.verbosity), [0.25, 0.5, null]);
  assert.deepEqual(values.map(q => q.erosion), [0.25, 0.5, 0.75]);
  assert.deepEqual(values.map(q => q.clone), [0.25, 0.25, 0.25]);
  assert.match(values[2].unavailable, /AST-Grep/);
});

Then("the quality means and contributing checkpoint counts are:", function (table) {
  for (const { metric, mean, count } of table.hashes()) {
    const key = metric === "AST-Grep" ? "astGrep" : metric;
    assert.deepEqual(this.correctnessReport.quality[key], { mean: Number(mean), count: Number(count) }, metric);
  }
});

Given("the first checkpoint links to the second checkpoint's measurement", function () {
  const path = join(this.correctnessWorkspace, "trial/problem-run.json");
  const index = JSON.parse(readFileSync(path));
  const row = name => index.results.find(entry => entry.checkpoint === name);
  row("checkpoint_1").evidence = row("checkpoint_2").evidence;
  writeFileSync(path, JSON.stringify(index));
});

Then("the first checkpoint keeps its verdict and the linked evidence but has no quality or grading totals", function () {
  const report = this.correctnessReport;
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
});
