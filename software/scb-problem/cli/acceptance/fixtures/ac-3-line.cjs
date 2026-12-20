const assert = require("node:assert/strict");
const {
  appendFileSync, linkSync, mkdirSync, readFileSync, readdirSync, readlinkSync, renameSync, statSync,
  symlinkSync, writeFileSync,
} = require("node:fs");
const { basename, join, relative } = require("node:path");

const [directory, ...extra] = process.argv.slice(2);
assert.deepEqual(extra, []);
assert.equal(process.cwd(), directory);
assert.equal(statSync(directory).mode & 0o777, 0o700);
const attempt = JSON.parse(readFileSync(join(directory, "request.json"), "utf8"));
assert.deepEqual(Object.keys(attempt).sort(), ["assets", "attemptId", "requirements", "startingFiles", "version"]);
assert.equal(attempt.version, 1);
assert.equal(attempt.attemptId, basename(directory));
const line = basename(process.argv[1], ".cjs");
assert.notEqual(line, "unselected");
const events = join(__dirname, "events");
const prior = readFileSync(events, "utf8").trim().split("\n").filter(Boolean).map(JSON.parse);
const number = prior.filter(({ role }) => role === "line").length + 1;
const current = `checkpoint_${number}`;
const source = join(directory, attempt.startingFiles);
const snapshot = "output/source/";
const evidence = "output/evidence/";
const task = readFileSync(join(directory, attempt.requirements), "utf8");
assert.ok(task.trim().length > 0);
assert.doesNotMatch(task, /%%%ENTRYPOINT:/);
const control = readFileSync(join(__dirname, "stop"), "utf8");
if (control === "selection-only") {
  assert.equal(number, 1);
  assert.deepEqual(readdirSync(join(directory, attempt.assets)), []);
} else {
  assert.deepEqual(readdirSync(join(directory, attempt.assets)), ["sde"]);
  assert.equal(readdirSync(join(directory, attempt.assets, "sde")).length, 4);
}
if (number === 1) {
  assert.deepEqual(readdirSync(source), []);
} else {
  assert.deepEqual(prior.at(-1), { role: "evaluation", checkpoint: `checkpoint_${number - 1}`, passed: 0 });
  assert.deepEqual(readdirSync(source).sort(), ["alias", "did_he_say_jump.py", "nested", "tool", "tool-copy"]);
  assert.deepEqual(readFileSync(join(source, "nested/data.bin")), Buffer.from([number - 1, 0, 255]));
  assert.equal(readFileSync(join(source, "tool"), "utf8"), "authored file\n");
  assert.equal(readlinkSync(join(source, "alias")), "nested/units");
  assert.equal(readlinkSync(join(source, "did_he_say_jump.py")), "alias/../main.py");
  assert.equal(readFileSync(join(source, "did_he_say_jump.py"), "utf8"), `checkpoint ${number - 1}\n`);
  assert.equal(statSync(join(source, "tool")).ino, statSync(join(source, "tool-copy")).ino);
  assert.equal(statSync(join(source, "tool")).nlink, 2);
}
appendFileSync(events, `${JSON.stringify({ role: "line", line, checkpoint: current, attemptId: attempt.attemptId })}\n`);

const stop = number === 2 ? control : "";
if (stop === "no launcher result") process.exit(0);
if (stop === "a malformed launcher result") {
  writeFileSync(join(directory, "result.json"), "{");
  process.exit(0);
}

const outputSource = join(directory, snapshot);
mkdirSync(join(outputSource, "nested/units"), { recursive: true });
mkdirSync(join(directory, evidence), { recursive: true });
writeFileSync(join(outputSource, "nested/data.bin"), Buffer.from([number, 0, 255]));
writeFileSync(join(outputSource, "nested/main.py"), `checkpoint ${number}\n`);
writeFileSync(join(outputSource, "tool"), "authored file\n", { mode: 0o700 });
linkSync(join(outputSource, "tool"), join(outputSource, "tool-copy"));
symlinkSync("nested/units", join(outputSource, "alias"));
symlinkSync("alias/../main.py", join(outputSource, "did_he_say_jump.py"));

const external = join(__dirname, "outside-snapshot");
const unsafe = join(outputSource, "unsafe");
switch (stop) {
  case "an absolute symlink":
    symlinkSync(external, unsafe);
    break;
  case "an escaping symlink":
    symlinkSync(relative(outputSource, external), unsafe);
    break;
  case "a dangling symlink":
    symlinkSync("missing", unsafe);
    break;
  case "a cyclic symlink chain":
    symlinkSync("cycle", unsafe);
    symlinkSync("unsafe", join(outputSource, "cycle"));
    break;
  case "a cyclic directory alias":
    symlinkSync("..", join(outputSource, "nested/loop"));
    break;
  case "an external hard link":
    linkSync(external, unsafe);
    break;
}
const dotPrefixedTimeout = stop === "a reported line timeout with dot-prefixed paths";
const timedOut = stop === "a reported line timeout" || dotPrefixedTimeout;
let resultSnapshot = snapshot;
let resultEvidence = evidence;
if (control === "dot-prefixed" || dotPrefixedTimeout) {
  resultSnapshot = `./${snapshot}`;
  resultEvidence = `./${evidence}`;
} else if (control === "embedded-dot") {
  resultSnapshot = "output/./source/";
  resultEvidence = "output/./evidence/";
} else if (control === "parent") {
  mkdirSync(join(directory, "output/staging"));
  resultSnapshot = "output/staging/../source/";
  resultEvidence = "output/staging/../evidence/";
} else if (control === "symlink-parent") {
  mkdirSync(join(directory, "output/actual/staging"), { recursive: true });
  renameSync(outputSource, join(directory, "output/actual/source"));
  renameSync(join(directory, evidence), join(directory, "output/actual/evidence"));
  symlinkSync("actual/staging", join(directory, "output/redirect"));
  resultSnapshot = "output/redirect/../source/";
  resultEvidence = "output/redirect/../evidence/";
} else if (stop === "an absolute result snapshot path") {
  resultSnapshot = outputSource;
} else if (stop === "an escaping result evidence path") {
  resultEvidence = "./output/../../";
} else if (stop === "a result path with a missing intermediate directory") {
  resultSnapshot = "output/missing-staging/../source/";
} else if (stop === "a result path with a file as an intermediate directory") {
  writeFileSync(join(directory, "output/not-a-directory"), "");
  resultSnapshot = "output/not-a-directory/../source/";
} else if (stop === "a result symlink that leaves and reenters the attempt") {
  symlinkSync(`../../${basename(directory)}/output`, join(directory, "output/back"));
  resultSnapshot = "output/back/../output/source/";
}
writeFileSync(join(directory, "result.json"), JSON.stringify({
  version: 1,
  attemptId: stop === "a result for a different attempt" ? "another-attempt" : attempt.attemptId,
  status: timedOut ? "timed_out" : "completed",
  reason: timedOut ? "controlled fixture timeout" : null,
  snapshot: resultSnapshot,
  evidence: resultEvidence,
}));
if (timedOut) process.exitCode = 1;
