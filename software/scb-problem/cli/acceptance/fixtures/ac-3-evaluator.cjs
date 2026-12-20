const assert = require("node:assert/strict");
const { appendFileSync, readFileSync, readdirSync, readlinkSync, statSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");

const [directory, ...extra] = process.argv.slice(2);
assert.deepEqual(extra, []);
assert.equal(process.cwd(), directory);
const submission = JSON.parse(readFileSync(join(directory, "submission.json"), "utf8"));
const { version, catalogRevision, problem, checkpoint, snapshot } = submission;
const events = join(__dirname, "events");
const prior = readFileSync(events, "utf8").trim().split("\n").map(JSON.parse);
const number = prior.filter(({ role }) => role === "line").length;
assert.equal(prior.at(-1).role, "line");
const control = readFileSync(join(__dirname, "stop"), "utf8");
const selectionOnly = control === "selection-only";
if (selectionOnly) assert.equal(number, 1);
assert.deepEqual(submission, {
  version: 1,
  catalogRevision: "9cd9ca3a51c3d3e2a99d2488a25baf73a2204451",
  problem: selectionOnly ? "cfgpipe" : "eve_jump_planner",
  checkpoint: `checkpoint_${number}`,
  snapshot: "source/",
});
const source = join(directory, snapshot);
assert.deepEqual(readdirSync(source).sort(), ["alias", "did_he_say_jump.py", "nested", "tool", "tool-copy"]);
assert.deepEqual(readFileSync(join(source, "nested/data.bin")), Buffer.from([number, 0, 255]));
assert.equal(readFileSync(join(source, "tool"), "utf8"), "authored file\n");
assert.equal(readlinkSync(join(source, "alias")), "nested/units");
assert.ok(statSync(join(source, "alias")).isDirectory());
assert.equal(readlinkSync(join(source, "did_he_say_jump.py")), "alias/../main.py");
assert.equal(readFileSync(join(source, "did_he_say_jump.py"), "utf8"), `checkpoint ${number}\n`);
assert.equal(statSync(join(source, "tool")).ino, statSync(join(source, "tool-copy")).ino);
assert.equal(statSync(join(source, "tool")).nlink, 2);
const incomplete = selectionOnly || (number === 2 && control === "an incomplete fixture evaluation");
const passed = incomplete ? 1 : 0;
appendFileSync(events, `${JSON.stringify({ role: "evaluation", checkpoint, passed })}\n`);
writeFileSync(join(directory, "evaluation.json"), JSON.stringify({
  version, evidenceKind: "controlled-offline", catalogRevision, problem, checkpoint,
  status: incomplete ? "interrupted" : "complete", passed, total: 2,
}));
