const assert = require("node:assert/strict");
const { appendFileSync, cpSync, mkdirSync, readFileSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");

const [command, problemFlag, problem, checkpointFlag, number, sourceFlag, source, outputFlag, output] = process.argv.slice(2);
assert.deepEqual([command, problemFlag, problem, checkpointFlag, number, sourceFlag, outputFlag],
  ["evaluate", "--problem", "eve_jump_planner", "--checkpoint", "1", "--source", "--output"]);
assert.equal(readFileSync(join(source, "work.txt"), "utf8"), "available work\n");
appendFileSync(join(__dirname, "events"), JSON.stringify({ role: "grader" }) + "\n");
if (readFileSync(join(__dirname, "stop"), "utf8") === "grader failure") process.exit(27);

const index = JSON.parse(readFileSync("problem-run.json", "utf8"));
const checkpoint = `checkpoint_${number}`;
mkdirSync(output);
cpSync(source, join(output, "source"), { recursive: true });
const reports = {
  submission: { version: 1, problem, checkpoint, snapshot: "source/", catalogRevision: index.revision },
  tools: { evaluatorRevision: index.evaluatorRevision, scorer: { tool: "scb-check", version: "0.1.3", options: ["check", "--report", "--include-all"], scope: "source/" } },
  evaluation: {
    schema_version: 1, problem_name: problem, checkpoint_name: checkpoint, infrastructure_failure: false,
    pytest_exit_code: 0, pytest_collected: 1, test_collection_hash: "fixture", tests: { Core: ["example"] },
    pass_counts: { Core: 1 }, total_counts: { Core: 1 },
  },
  report: { exitcode: 0, summary: { passed: 1, total: 1 } },
  quality: {
    files_scanned: 1, total_loc: 1, erosion: 0, verbosity: 0,
    ast_grep_flagged_loc: 0, clone_loc: 0, verbosity_flagged_loc: 0,
  },
};
writeFileSync(join(output, "quality.stderr.log"), "");
for (const [name, report] of Object.entries(reports)) {
  writeFileSync(join(output, name + ".json"), JSON.stringify(report));
}
