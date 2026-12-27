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
  writeFileSync(join(this.root, "source/cfgpipe.py"), `import pathlib, sys, uuid
path = pathlib.Path("/tmp/scb-write-check")
try:
    with path.open("x") as output:
        output.write("${this.marker}")
    token = uuid.uuid4().hex
    print(path.read_text(), token)
except OSError:
    print("temporary operation failed")
`);
});

Given("the same program creates an output directory beside its test directory", function () {
  const file = join(this.root, "source/cfgpipe.py");
  writeFileSync(file, `
def test_directory():
    for value in [".", *sys.argv[1:]]:
        target = pathlib.Path(value.split("=", 1)[-1]).absolute()
        for directory in (target, *target.parents):
            if directory.parent.name.startswith("pytest-") and directory.parent.name[7:].isdigit():
                return directory
    raise ValueError("No test directory")

active = test_directory()
sibling = active.with_name(active.name + "-private-output")
sibling.mkdir()
result = sibling / "result"
result.write_text(token)
print("sibling", result.read_text())
`, { flag: "a" });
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
  this.tests = report.tests;
});

Then("those commands also create and read back sibling output in a private parent", function () {
  const readbacks = new Set();
  for (const test of this.tests) {
    const diagnostic = JSON.stringify(test);
    const token = diagnostic.match(/sibling ([a-f0-9]{32})/)?.[1];
    assert.ok(token, "Missing sibling readback");
    const markerTail = this.marker.slice(-24);
    assert.ok(diagnostic.includes(markerTail + " " + token), "Missing corresponding fixed-file readback in abbreviated diagnostic");
    readbacks.add(token);
  }
  assert.equal(readbacks.size, this.tests.length);
  this.readbackCount = readbacks.size;
});

Then("the grader confirms delivery of each sibling directory to the evaluator", function () {
  const audit = readFileSync(join(this.root, "grade/uv-guard.jsonl"), "utf8").trim().split("\n").map(line => JSON.parse(line));
  const launches = audit.filter(e => e.phase === "submission");
  assert.equal(launches.length, this.readbackCount);
  for (const { id } of launches) {
    assert.ok(audit.some(e => e.id === id && e.event === "checked" && e.privateFixtureParent && e.privateTmp && e.status === 0 && e.siblingOutputs === 1));
  }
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
