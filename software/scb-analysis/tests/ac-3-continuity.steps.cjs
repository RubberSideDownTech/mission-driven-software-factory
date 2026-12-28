const assert = require("node:assert/strict");
const { chmodSync, mkdirSync, readFileSync, rmSync, symlinkSync, unlinkSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");
const { Given, Then } = require("@cucumber/cucumber");

function checkpoints(world) {
  assert.equal(world.analysisResult.status, 0, world.analysisResult.stderr);
  return JSON.parse(readFileSync(join(world.output, "report.json"))).checkpoints;
}

Given("checkpoint two has {string} with an intact retry and separate assets", function (condition) {
  const [third, second, first] = this.v1Index.results;
  assert.equal(first.checkpoint, "checkpoint_1");
  first.gradedSource = "retained/first/";
  second.gradedSource = "retained/second/";
  const graded = join(this.trial, first.gradedSource);
  const attempt = join(this.trial, "attempts/a2");
  const starting = join(attempt, "actual");
  const retry = join(this.trial, "attempts/retry");
  second.attemptIds.push("retry");
  for (const path of [graded, starting, join(retry, "source")]) {
    mkdirSync(path, { recursive: true });
    writeFileSync(join(path, "main"), Buffer.from([0, 255]));
    writeFileSync(join(path, "other"), Buffer.from([0, 255]));
  }
  writeFileSync(join(retry, "attempt.json"), JSON.stringify({ attemptId: "retry", startingFiles: "source/" }));
  mkdirSync(join(attempt, "assets"));
  writeFileSync(join(attempt, "assets", "input"), "not carried");
  const record = join(attempt, "attempt.json");
  const data = { ...JSON.parse(readFileSync(record)), startingFiles: "actual/", inputs: { assets: "assets/" } };
  mkdirSync(join(this.trial, second.gradedSource), { recursive: true });
  writeFileSync(join(this.trial, second.gradedSource, "new"), "changed");
  assert.deepEqual(third.attemptIds, ["a3"]);
  const file = join(starting, "main");
  switch (condition) {
    case "identical trees": break;
    case "a changed starting byte": writeFileSync(file, Buffer.from([0, 254])); break;
    case "a changed graded byte": writeFileSync(join(graded, "main"), Buffer.from([0, 254])); break;
    case "an extra empty directory": mkdirSync(join(starting, "empty")); break;
    case "a changed executable bit": chmodSync(file, 0o755); break;
    case "a link instead of a regular file": unlinkSync(file); symlinkSync("other", file); break;
    case "missing starting files": rmSync(starting, { recursive: true }); break;
    case "no indexed graded tree": delete first.gradedSource; break;
    case "a missing graded directory": rmSync(graded, { recursive: true }); break;
    case "no indexed first attempt": second.attemptIds = []; break;
    case "assets linked as starting files": data.inputs.assets = "actual/"; break;
    case "assets linked as graded source": data.inputs.assets = "../../retained/first/"; break;
    case "no first attempt record": unlinkSync(record); break;
    case "the wrong attempt identity": data.attemptId = "retry"; break;
    case "a link back to the graded tree": data.startingFiles = "../../retained/first/"; break;
    case "an unsafe link inside the source": symlinkSync("../assets/input", join(starting, "link")); break;
    default: assert.fail(condition);
  }
  if (condition !== "no first attempt record") writeFileSync(record, JSON.stringify(data));
  writeFileSync(join(this.trial, "problem-run.json"), JSON.stringify(this.v1Index));
});

Then("the first attempt at checkpoint two has source continuity {string} from checkpoint one", function (state) {
  const [one, two, three] = checkpoints(this);
  assert.equal(one.sourceContinuity, null);
  const check = two.sourceContinuity;
  assert.equal(check.state, state);
  assert.equal(check.previousCheckpoint, one.checkpoint);
  assert.equal(check.attemptId, this.v1Index.results[1].attemptIds[0] ?? null);
  assert.equal(one.gradedSource, this.v1Index.results[2].gradedSource ?? null);
  if (state === "unavailable") assert.ok(check.reason);
  else {
    assert.equal(two.attempts[0].record.data.startingFiles, "actual/");
    assert.match(check.gradedDigest, /^[a-f0-9]{64}$/);
    assert.match(check.startingDigest, /^[a-f0-9]{64}$/);
    assert.equal(check.gradedDigest === check.startingDigest, state === "matched");
  }
  assert.equal(three.sourceContinuity.previousCheckpoint, two.checkpoint);
  assert.equal(three.sourceContinuity.state, "mismatch");
});

Then("the separate archive checks still match and the recorded test counts are unchanged", function () {
  const rows = checkpoints(this);
  assert.ok(rows.every(row => row.submissionCheck.state === "matched"));
  assert.deepEqual(rows[1].correctness.counts.strict, { passed: 6, total: 19, passRate: 6 / 19 });
});

Given("the graded tree for checkpoint one resolves outside the trial", function () {
  this.v1Index.results[2].gradedSource = "outside";
  symlinkSync(this.home, join(this.trial, "outside"));
  rmSync(this.output, { recursive: true });
  writeFileSync(join(this.trial, "problem-run.json"), JSON.stringify(this.v1Index));
});

Then("the diagnostic attempt lacks prior source evidence and the last checkpoint has no handoff", function () {
  const [one, two, three] = checkpoints(this);
  assert.equal(one.sourceContinuity, null);
  assert.equal(two.sourceContinuity.state, "unavailable");
  assert.equal(three.sourceContinuity, null);
});
