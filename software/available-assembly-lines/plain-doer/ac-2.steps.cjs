const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const { lstatSync, readFileSync, readdirSync, rmSync, statSync } = require("node:fs");
const { isAbsolute, join, relative, resolve, sep } = require("node:path");
const { After, Given, Then, When } = require("@cucumber/cucumber");

After({ tags: "@plain-doer-ac-2" }, function () {
  if (this.root) rmSync(this.root, { recursive: true, force: true });
});

Given("the controlled worker leaves a greeting program in its authored source", function () {
  this.launchEnv.PLAIN_DOER_FIXTURE_GREETING = "1";
});

Then(/^before the greeting program is authored, the worker source contains (the supplied files|nothing)$/, function (expected) {
  const seeded = join(this.fixture, "source-before-greeting");
  const entries = readdirSync(seeded, { recursive: true }).sort();
  if (expected === "nothing") {
    assert.deepEqual(entries, []);
    return;
  }
  const request = JSON.parse(readFileSync(join(this.attempt, "request.json"), "utf8"));
  const supplied = join(this.attempt, request.startingFiles);
  assert.deepEqual(entries, ["docs", "docs/notes.txt", "greet.sh"]);
  assert.ok(lstatSync(join(seeded, "docs")).isDirectory());
  for (const file of ["docs/notes.txt", "greet.sh"]) {
    const before = join(seeded, file);
    const original = join(supplied, file);
    const stat = lstatSync(before);
    assert.ok(stat.isFile());
    assert.deepEqual(readFileSync(before), readFileSync(original));
    assert.equal(stat.mode & 0o100, statSync(original).mode & 0o100);
  }
});

When("the simulated worker is disposed of", function () {
  const worker = join(this.fixture, "fixture-worker");
  this.authoredGreeting = readFileSync(join(worker, "source", "greet.sh"));
  assert.ok(statSync(join(worker, "plain-doer-source.v1")).isFile());
  rmSync(this.fixture, { recursive: true });
  assert.throws(() => statSync(worker), { code: "ENOENT" });
});

function retainedDirectory(attempt, path) {
  assert.equal(typeof path, "string");
  assert.ok(!isAbsolute(path), "the result must use a relative path");
  const directory = resolve(attempt, path);
  const fromAttempt = relative(attempt, directory);
  assert.ok(fromAttempt && fromAttempt !== ".." && !fromAttempt.startsWith(`..${sep}`),
    "the retained directory must be inside the attempt");
  assert.ok(statSync(directory).isDirectory());
  return directory;
}

Then(/^the matching completed result points to retained evidence and (a greeting program and unchanged supporting files|a greeting program only), without the supplied asset$/, function (retainedSource) {
  assert.equal(this.result.status, 0, this.result.stdout + this.result.stderr);
  const request = JSON.parse(readFileSync(join(this.attempt, "request.json"), "utf8"));
  const resultPath = join(this.attempt, "result.json");
  const result = JSON.parse(readFileSync(resultPath, "utf8"));
  assert.deepEqual(result, {
    version: 1,
    attemptId: request.attemptId,
    status: "completed",
    reason: null,
    snapshot: result.snapshot,
    evidence: result.evidence,
  });
  assert.equal(this.result.stdout, `Completed: ${resultPath}\n`);
  assert.equal(this.result.stderr, "");

  const evidence = retainedDirectory(this.attempt, result.evidence);
  assert.ok(statSync(join(evidence, "execution.json")).isFile());
  this.snapshot = retainedDirectory(this.attempt, result.snapshot);
  const withSupport = retainedSource === "a greeting program and unchanged supporting files";
  assert.deepEqual(readdirSync(this.snapshot).sort(), withSupport ? ["docs", "greet.sh"] : ["greet.sh"]);
  if (withSupport) {
    const notes = "docs/notes.txt";
    assert.deepEqual(readdirSync(join(this.snapshot, "docs")), ["notes.txt"]);
    assert.deepEqual(readFileSync(join(this.snapshot, notes)),
      readFileSync(join(this.attempt, request.startingFiles, notes)));
  }
  const program = join(this.snapshot, "greet.sh");
  assert.deepEqual(readFileSync(program), this.authoredGreeting);
  assert.equal(statSync(program).mode & 0o100, 0o100);
});

Then("the retrieved program prints one greeting per supplied name", function () {
  const names = readFileSync(join(this.attempt, "input/assets/data/names 'and friends'.txt"));
  const greeting = join(this.snapshot, "greet.sh");
  assert.ok(lstatSync(greeting).isFile());
  assert.equal(readFileSync(greeting, "utf8"), `#!/bin/sh
set -eu
while IFS= read -r name; do
  printf 'Hello, %s!\\n' "$name"
done
`);
  const program = spawnSync(greeting, [], {
    cwd: this.snapshot,
    env: { PATH: "/usr/bin:/bin" },
    input: names,
    encoding: "utf8",
    timeout: 5_000,
  });
  assert.ifError(program.error);
  assert.equal(program.signal, null);
  assert.equal(program.status, 0, program.stderr);
  assert.equal(program.stdout, "Hello, Ada!\nHello, Grace!\n");
  assert.equal(program.stderr, "");
});
