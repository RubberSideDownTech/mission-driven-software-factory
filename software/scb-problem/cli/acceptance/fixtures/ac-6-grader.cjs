const assert = require("node:assert/strict");
const { appendFileSync, cpSync, mkdirSync, readFileSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");

const [command, problemFlag, problem, checkpointFlag, number, sourceFlag, source, outputFlag, output] = process.argv.slice(2);
const condition = readFileSync(join(__dirname, "stop"), "utf8");
const expectedNumber = condition === "complete plan"
  ? String(readFileSync(join(__dirname, "events"), "utf8").trim().split("\n").map(JSON.parse).filter(e => e.role === "line").length)
  : "1";
assert.deepEqual([command, problemFlag, problem, checkpointFlag, number, sourceFlag, outputFlag],
  ["evaluate", "--problem", "eve_jump_planner", "--checkpoint", expectedNumber, "--source", "--output"]);
assert.equal(readFileSync(join(source, "work.txt"), "utf8"), "available work\n");
appendFileSync(join(__dirname, "events"), JSON.stringify({ role: "grader" }) + "\n");
if (condition === "grader failure") process.exit(27);

const index = JSON.parse(readFileSync("problem-run.json", "utf8"));
const checkpoint = `checkpoint_${number}`;
const timing = index.results.find(row => row.checkpoint === checkpoint).timing.grading;
assert.equal(process.env.SCB_GRADE_LIMIT_SECONDS, String(timing.window.seconds));
assert.equal(process.env.SCB_GRADE_OVERHEAD_SECONDS, String(timing.window.overhead));
mkdirSync(output);
cpSync(source, join(output, "source"), { recursive: true });
const reports = {
  submission: { version: 1, problem, checkpoint, snapshot: "source/", catalogRevision: index.revision },
  tools: { evaluatorRevision: index.evaluatorRevision, scorer: { tool: "scb-check", version: "0.1.3", options: ["check", "--report", "--include-all"], scope: "source/" } },
  evaluation: {
    schema_version: 1, problem_name: problem, checkpoint_name: checkpoint, infrastructure_failure: false,
    pytest_exit_code: 0, pytest_collected: 1,
    test_collection_hash: [
      "71a17f5fbd818bf1aee88d062e57925a8a793577bc40aaa4929ff317e44ace09",
      "f09d1bf6674b2bdd2a23741af4efb1c904438e41b178e5e8d6610bad342fc509",
      "05f53667c87bdf26235ff1e33367a06a30e79f8283d9495e874bd2eda4541fd8",
    ][Number(number) - 1],
    tests: { [checkpoint + "-Core"]: { passed: ["example", "example[two words]"], failed: [], skipped: [] } },
    pass_counts: { Core: 2, Regression: 0, Functionality: 0, Error: 0 },
    total_counts: { Core: 2, Regression: 0, Functionality: 0, Error: 0 },
  },
  report: {
    exitcode: 0, summary: { passed: 2, total: 2, collected: 2 },
    tests: ["example", condition === "substituted execution" ? "other[two words]" : "example[two words]"].map(id => ({
      nodeid: "test_" + checkpoint + ".py::" + id, keywords: [], outcome: "passed",
      setup: { outcome: "passed" }, call: { outcome: "passed" }, teardown: { outcome: "passed" },
    })),
  },
  quality: {
    files_scanned: 1, total_loc: 1, erosion: 0, verbosity: 0,
    ast_grep_flagged_loc: 0, clone_loc: 0, verbosity_flagged_loc: 0,
  },
};
writeFileSync(join(output, "quality.stderr.log"), "");
for (const [name, report] of Object.entries(reports)) {
  writeFileSync(join(output, name + ".json"), JSON.stringify(report));
}
