const { Given, When, Then } = require("@cucumber/cucumber");
const { execFileSync } = require("node:child_process");
const { randomUUID } = require("node:crypto");
const { mkdtempSync, mkdirSync, readFileSync, writeFileSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const assert = require("node:assert/strict");

Given("a synthetic submission that leaves a file at a fixed path under \\/tmp", function () {
  assert.equal(process.env.SCB_TMP_PROBE, "approved", "Requires a supervised billable grader");
  this.root = mkdtempSync(join(tmpdir(), "private-tmp-"));
  console.log("Private temporary file probe: " + this.root);
  mkdirSync(join(this.root, "source"));
  this.marker = randomUUID();
  writeFileSync(join(this.root, "source/cfgpipe.py"), `import pathlib, uuid
path = pathlib.Path("/tmp/scb-write-check")
try:
    with path.open("x") as output:
        output.write("${this.marker}")
    print(path.read_text(), uuid.uuid4().hex)
except OSError:
    print("temporary operation failed")
`);
});

When("the offline Fabro grader evaluates it without a doer", { timeout: 760000 }, function () {
  execFileSync(join(__dirname, "grade.ts"), [
    "evaluate", "--problem", "cfgpipe", "--checkpoint", "1",
    "--source", join(this.root, "source"), "--output", join(this.root, "grade"),
  ], { cwd: this.root, stdio: "inherit", timeout: 720000 });
});

Then("multiple commands independently create and read back the file without overwriting a previous command's file", function () {
  const report = JSON.parse(readFileSync(join(this.root, "grade/report.json"), "utf8"));
  assert.doesNotMatch(JSON.stringify(report.tests), /temporary operation failed/);
  const successes = JSON.stringify(report.tests).match(new RegExp(this.marker + " [a-f0-9]{32}", "g"));
  assert.ok(new Set(successes).size >= 2);
});

Then("the grader reports the program failures and confirms removal", function () {
  const verdict = JSON.parse(readFileSync(join(this.root, "grade/evaluation.json"), "utf8"));
  assert.equal(verdict.pytest_exit_code, 1);
  assert.equal(verdict.pytest_collected, 37);
  assert.equal(JSON.parse(readFileSync(join(this.root, "grade/report.json"), "utf8")).summary.failed, 37);
  const receipt = JSON.parse(readFileSync(join(this.root, "grade/fabro-release.json"), "utf8"));
  assert.equal(receipt.status, "succeeded");
  assert.equal(receipt.removed, true);
});
