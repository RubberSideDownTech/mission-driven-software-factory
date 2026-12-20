const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const { createHash } = require("node:crypto");
const { appendFileSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } = require("node:fs");
const { basename, join } = require("node:path");

const [attempt, ...extra] = process.argv.slice(2);
assert.deepEqual(extra, []);
assert.equal(process.cwd(), attempt);
assert.equal(statSync(attempt).mode & 0o777, 0o700);
const request = JSON.parse(readFileSync(join(attempt, "request.json"), "utf8"));
assert.deepEqual(Object.keys(request).sort(), ["assets", "attemptId", "requirements", "startingFiles", "version"]);
assert.equal(request.version, 1);
assert.equal(request.attemptId, basename(attempt));

const archive = readFileSync(join(__dirname, "submission.tar"));
assert.equal(createHash("sha256").update(archive).digest("hex"),
  require("./submission-pin.json").sha256);
const snapshot = "output/source/";
const evidence = "output/evidence/";
mkdirSync(join(attempt, snapshot), { recursive: true });
mkdirSync(join(attempt, evidence));
execFileSync("tar", ["-xf", "-", "-C", join(attempt, snapshot)], { input: archive, timeout: 5_000 });
assert.deepEqual(readdirSync(join(attempt, snapshot)).sort(), ["did_he_say_jump.py", "requirements.txt"]);
assert.equal(readFileSync(join(attempt, snapshot, "requirements.txt")).length, 0);
appendFileSync(join(__dirname, "launches.jsonl"), `${JSON.stringify({ attemptId: request.attemptId })}\n`);
writeFileSync(join(attempt, "result.json"), JSON.stringify({
  version: 1, attemptId: request.attemptId, status: "completed", reason: null, snapshot, evidence,
}));
