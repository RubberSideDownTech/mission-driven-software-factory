const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const { copyFileSync, readFileSync, renameSync, symlinkSync, unlinkSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");
const { Given, Then } = require("@cucumber/cucumber");

function report(world) {
  assert.equal(world.analysisResult.status, 0, world.analysisResult.stderr);
  return JSON.parse(readFileSync(join(world.output, "report.json")));
}

Given("the second checkpoint has {string} and an unindexed intact copy", function (condition) {
  const index = this.archiveIndex;
  const row = index.results[1];
  if (condition.includes("elsewhere")) {
    copyFileSync(join(this.trial, row.submission), join(this.trial, "indexed.tar"));
    copyFileSync(join(this.trial, row.digest), join(this.trial, "recorded.sha256"));
    row.submission = "indexed.tar";
    row.digest = "recorded.sha256";
  }
  const file = join(this.trial, row.submission);
  const checksum = join(this.trial, row.digest);
  copyFileSync(file, join(this.trial, "inspection-copy/submission.tar"));
  copyFileSync(checksum, join(this.trial, "inspection-copy/submission.sha256"));
  const bytes = readFileSync(file);
  const hash = () => createHash("sha256").update(bytes).digest("hex");
  this.expected = hash();
  this.observed = hash();
  switch (condition) {
    case "the original files": break;
    case "a large matching archive": {
      const large = Buffer.concat([bytes, Buffer.alloc(192 * 1024)]);
      this.expected = this.observed = createHash("sha256").update(large).digest("hex");
      writeFileSync(file, large);
      writeFileSync(checksum, this.expected + "  submission.tar\n");
      break;
    }
    case "an uppercase checksum":
      writeFileSync(checksum, this.expected.toUpperCase() + "  submission.tar\n");
      this.expected = null;
      break;
    case "no final newline":
      writeFileSync(checksum, this.expected + "  submission.tar");
      this.expected = null;
      break;
    case "a changed linked archive elsewhere and intact conventional files":
    case "one changed archive byte":
      bytes[bytes.length - 1] ^= 1;
      writeFileSync(file, bytes);
      this.observed = hash();
      break;
    case "a changed linked checksum elsewhere and intact conventional files":
    case "another valid digest":
      this.expected = "a".repeat(64);
      writeFileSync(checksum, this.expected + "  submission.tar\n");
      break;
    case "a checksum for another name":
      writeFileSync(checksum, this.expected + "  ../inspection-copy/submission.tar\n");
      this.expected = null;
      break;
    case "a missing checksum file":
      unlinkSync(checksum);
      this.expected = null;
      break;
    case "a missing archive file":
      unlinkSync(file);
      this.observed = null;
      break;
    case "neither link":
      delete row.submission;
      this.observed = null;
      delete row.digest;
      this.expected = null;
      break;
    case "an unindexed checksum":
      row.digest = null;
      this.expected = null;
      break;
    default: assert.fail(condition);
  }
  writeFileSync(join(this.trial, "problem-run.json"), JSON.stringify(index));
});

Then("the analyst sees {string} for the second submission because of {string}", function (state, reason) {
  const { checkpoints } = report(this);
  assert.equal(checkpoints[1].submission, this.archiveIndex.results[1].submission ?? null);
  assert.equal(checkpoints[1].digest, this.archiveIndex.results[1].digest ?? null);
  const check = checkpoints[1].submissionCheck;
  assert.equal(check.state, state);
  assert.equal(check.expectedSha256, this.expected);
  assert.equal(check.actualSha256, this.observed);
  if (state === "matched") assert.equal(check.reason, null);
  else assert.ok(check.reason.includes(reason), check.reason);
  this.unverified = state === "matched" ? [] : ["checkpoint_2"];
});

Then("the report names every unverified submission without changing the recorded test counts", function () {
  const { checkpoints, unverifiedSubmissions } = report(this);
  assert.deepEqual(unverifiedSubmissions, this.unverified);
  assert.equal(checkpoints[0].submissionCheck.state, "matched");
  assert.equal(checkpoints[2].submissionCheck.state, "matched");
  assert.equal(checkpoints[1].verdict.selected, true);
  assert.deepEqual(checkpoints[1].correctness.counts.strict, { passed: 6, total: 19, passRate: 6 / 19 });
});

Then("both normal and diagnostic archives match and no archive is expected for unattempted work", function () {
  const { checkpoints, unverifiedSubmissions } = report(this);
  assert.deepEqual(checkpoints.map(row => row.submissionCheck?.state ?? null), ["matched", "matched", null]);
  assert.deepEqual(unverifiedSubmissions, []);
});

Given("an indexed {string} resolves outside the retained package", function (file) {
  const target = join(this.trial, this.archiveIndex.results[1][file]);
  const outside = join(this.ac2Workspace, "external");
  renameSync(target, outside);
  symlinkSync(outside, target);
});
