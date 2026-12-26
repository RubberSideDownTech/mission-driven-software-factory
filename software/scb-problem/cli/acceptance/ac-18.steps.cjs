const assert = require("node:assert/strict");
const { execFileSync, spawnSync } = require("node:child_process");
const {
  cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, readlinkSync, realpathSync,
  renameSync, rmSync, statSync, symlinkSync, writeFileSync,
} = require("node:fs");
const { createHash } = require("node:crypto");
const { tmpdir } = require("node:os");
const { delimiter, dirname, join, resolve } = require("node:path");
const { After, Given, Then, When } = require("@cucumber/cucumber");

const revision = "9cd9ca3a51c3d3e2a99d2488a25baf73a2204451";
const problem = "eve_jump_planner";
const factoryProblem = resolve(__dirname, "../..");
const json = (path) => JSON.parse(readFileSync(path, "utf8"));
const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");

function offlineLine(mode) {
  const assert = require("node:assert/strict");
  const fs = require("node:fs");
  const { join } = require("node:path");
  const args = process.argv.slice(2);
  assert.equal(args.length, 1);
  const [attempt] = args;
  assert.equal(process.cwd(), attempt);
  assert.equal(fs.statSync(attempt).mode & 0o777, 0o700);
  assert.equal(process.env.CALLER_SECRET, undefined);
  assert.equal(process.env.SCBENCH_PROBLEMS_PATH, undefined);
  assert.deepEqual(fs.readdirSync(attempt).sort(), ["input", "request.json"]);
  assert.deepEqual(fs.readdirSync(join(attempt, "input")).sort(), ["assets", "source", "task.md"]);
  for (const path of ["input", "input/assets", "input/source"]) {
    const entry = fs.lstatSync(join(attempt, path));
    assert.ok(entry.isDirectory(), path);
    assert.equal(entry.mode & 0o777, 0o700, path);
  }
  for (const path of ["request.json", "input/task.md"]) {
    const entry = fs.lstatSync(join(attempt, path));
    assert.ok(entry.isFile(), path);
    assert.equal(entry.mode & 0o777, 0o600, path);
  }
  const request = JSON.parse(fs.readFileSync(join(attempt, "request.json"), "utf8"));
  assert.deepEqual(Object.keys(request).sort(), ["assets", "attemptId", "requirements", "startingFiles", "version"]);
  assert.equal(request.version, 1);

  const evidence = join(attempt, "output/evidence");
  const source = join(attempt, "output/source");
  const starting = join(attempt, request.startingFiles);
  if (mode === "safe-links") {
    assert.equal(fs.readlinkSync(join(starting, "keep-link")), "keep.txt");
    assert.equal(fs.readFileSync(join(starting, "keep-link"), "utf8"), "Unchanged starting file\n");
    assert.equal(fs.readlinkSync(join(starting, "settings-alias")), "settings");
    assert.equal(fs.readlinkSync(join(starting, "settings-file")), "settings-alias/../settings-alias/default.txt");
    assert.equal(fs.readFileSync(join(starting, "settings-file"), "utf8"), "Starting settings\n");
  }
  fs.mkdirSync(evidence, { recursive: true });
  fs.cpSync(starting, source, { recursive: true, verbatimSymlinks: true });
  fs.mkdirSync(join(source, "lib"));
  fs.writeFileSync(join(source, "lib/program.txt"), "New implementation bytes\n");
  if (mode === "safe-links") {
    fs.symlinkSync("../lib/program.txt", join(source, "lib/local-link"));
    fs.symlinkSync("lib/local-link", join(source, "program-link"));
    fs.mkdirSync(join(source, "lib/templates"));
    fs.writeFileSync(join(source, "lib/templates/default.txt"), "New template\n");
    fs.symlinkSync("lib/templates/", join(source, "templates"));
    fs.symlinkSync("templates/default.txt", join(source, "default-template"));
  }
  const deadline = mode.startsWith("deadline");
  const unsafeLink = mode.startsWith("unsafe-timeout-") ? mode.slice("unsafe-timeout-".length) : null;
  const status = unsafeLink !== null || ["unreadable-timeout", "deadline-timed_out", "signal-timed_out", "timed_out"].includes(mode)
    ? "timed_out" : ["failed", "signal-failed"].includes(mode) ? "failed" : "completed";
  const snapshot = status === "failed" ? null : "output/source/";
  const requirements = mode === "missing-input" ? "missing.md"
    : mode === "wrong-input" ? "wrong.md" : `../../${request.requirements}`;
  fs.writeFileSync(join(evidence, "wrong.md"), "Not the supplied statement\n");
  fs.writeFileSync(join(evidence, "configuration.json"), '{"engine":"offline"}\n');
  if (mode !== "missing-native") fs.writeFileSync(join(evidence, "native.log"), "offline execution record\n");
  if (mode !== "missing-evidence") {
    const record = {
      attemptId: mode === "wrong-evidence-id" ? "another-attempt" : request.attemptId,
      runId: "offline-line",
      startingFiles: `../../${request.startingFiles}`, elapsedMs: null, requested: null, observed: null,
      billingBasis: null, chargeUsd: null, tokens: null,
      inputs: { requirements, assets: `../../${request.assets}` },
      snapshot: mode === "wrong-snapshot" ? "." : snapshot === null ? null : "../source/",
      outcome: mode === "wrong-outcome" ? "failed"
        : ["missing", "malformed", "mismatched", "deadline", "deadline-malformed"].includes(mode) ? null : status,
      configuration: "configuration.json",
      nativeEvidence: { harness: "alternate", path: "native.log" },
    };
    if (mode.startsWith("omit-")) delete record[mode.slice("omit-".length)];
    if (mode === "incomplete-model") record.observed = { provider: "offline", model: null };
    if (mode === "incomplete-tokens") record.tokens = { input: 0, output: 0, cached: null };
    fs.writeFileSync(join(evidence, "attempt.json"), mode === "malformed-evidence" ? "{" : JSON.stringify(record));
  }
  if (unsafeLink !== null) {
    if (unsafeLink === "special") {
      require("node:child_process").execFileSync("mkfifo", [join(source, "lib/pipe")]);
    }
    if (unsafeLink === "escape-through-alias") {
      fs.mkdirSync(join(source, "lib/deep"));
      fs.mkdirSync(join(source, "lib/templates"));
      fs.symlinkSync("../templates", join(source, "lib/deep/alias"));
    }
    const targets = {
      "cycle-through-directory": "lib/../unsafe-link/program.txt",
      "escape-through-alias": "lib/deep/alias/../../../evidence/native.log",
      absolute: join(source, "lib/program.txt"),
      escaping: "../../input/task.md",
      cyclic: "unsafe-link",
      dangling: "lib/absent",
      special: "lib/pipe",
    };
    assert.ok(Object.hasOwn(targets, unsafeLink));
    fs.symlinkSync(targets[unsafeLink], join(source, "unsafe-link"));
  }
  if (mode === "unreadable-timeout") {
    const closedFile = join(attempt, "00-closed-file");
    const closedDir = join(attempt, "01-closed-dir");
    fs.writeFileSync(closedFile, "inaccessible\n");
    fs.mkdirSync(closedDir);
    fs.writeFileSync(join(closedDir, "nested"), "inaccessible\n");
    fs.chmodSync(closedFile, 0);
    fs.chmodSync(closedDir, 0);
    assert.throws(() => fs.readFileSync(closedFile), { code: "EACCES" });
    assert.throws(() => fs.readdirSync(closedDir), { code: "EACCES" });
  }
  fs.writeSync(1, "alternate launcher invoked\n");

  if (deadline) {
    fs.writeFileSync(join(evidence, "launcher.pid"), String(process.pid));
    setInterval(() => {}, 1000);
  }
  if (mode === "missing" || mode === "deadline") return;
  const result = {
    version: 1, attemptId: mode === "mismatched" ? "different-attempt" : request.attemptId,
    status, reason: status === "completed" ? null : `reported ${status}`,
    snapshot, evidence: "output/evidence/",
  };
  fs.writeFileSync(join(attempt, "result.json"),
    ["malformed", "deadline-malformed"].includes(mode) ? "{" : JSON.stringify(result));
  if (mode.startsWith("signal-")) process.kill(process.pid, "SIGKILL");
  if (mode === "nonzero-completed") process.exitCode = 7;
  else if (status !== "completed") process.exitCode = 1;
}

function prepareImplementation(mode, useShippedCatalog) {
  this.lineMode = mode;
  assert.ok(process.env.SCB_TEST_CATALOG, "Provision the complete pinned SCB catalog as SCB_TEST_CATALOG.");
  this.catalog = realpathSync(process.env.SCB_TEST_CATALOG);
  this.root = mkdtempSync(join(tmpdir(), "scb-ac18-"));
  this.cwd = join(this.root, "operator");
  this.home = join(this.root, "home");
  const bin = join(this.root, "bin");
  for (const directory of [this.cwd, this.home, bin, join(this.cwd, "empty")]) mkdirSync(directory);
  const stop = join(this.root, "unexpected-tool");
  this.stop = stop;
  for (const name of ["fabro", "slop-code", "scb-check", "uv", "docker", "launch"]) {
    writeFileSync(join(bin, name), `#!/bin/sh\nprintf '%s\\n' "$0" >> '${stop.replaceAll("'", "'\\''")}'\nexit 1\n`,
      { mode: 0o755 });
  }
  const software = join(this.root, "copy/software");
  const cli = join(software, "scb-problem");
  const lines = join(software, "available-assembly-lines");
  mkdirSync(lines, { recursive: true });
  mkdirSync(join(cli, "node_modules"), { recursive: true });
  mkdirSync(join(software, "scb-analysis"));
  cpSync(join(factoryProblem, "cli"), join(cli, "cli"), { recursive: true });
  cpSync(join(factoryProblem, "scb"), join(cli, "scb"));
  for (const file of ["help.ts", "pins.ts"]) {
    cpSync(join(factoryProblem, "../scb-analysis", file), join(software, "scb-analysis", file));
  }
  symlinkSync(dirname(require.resolve("yaml/package.json")), join(cli, "node_modules/yaml"), "dir");
  this.lineId = useShippedCatalog ? "plain-doer" : "offline-line";
  const catalogPath = join(lines, "catalog.json");
  if (useShippedCatalog) {
    cpSync(join(factoryProblem, "../available-assembly-lines/catalog.json"), catalogPath);
  } else {
    writeFileSync(catalogPath, JSON.stringify({
      "offline-line": { input: "task-v1", launcher: "offline/launch" },
    }));
  }
  const entry = json(catalogPath)[this.lineId];
  assert.ok(entry, `Missing catalog entry for ${this.lineId}`);
  assert.match(entry.launcher, /^[\w-]+\/[\w-]+$/);
  const offlineLauncher = join(lines, entry.launcher);
  mkdirSync(dirname(offlineLauncher), { recursive: true });
  this.lineStarted = join(this.root, "line-started");
  writeFileSync(offlineLauncher,
    `#!/usr/bin/env node\nrequire("node:fs").writeFileSync(${JSON.stringify(this.lineStarted)}, "");\n(${offlineLine.toString()})(${JSON.stringify(mode)});\n`,
    { mode: 0o755 });
  this.launcher = join(cli, "scb");
  this.env = {
    HOME: this.home, TMPDIR: this.root, PATH: [bin, dirname(process.execPath), process.env.PATH ?? ""].join(delimiter),
    SCBENCH_PROBLEMS_PATH: this.catalog, SCB_IMPLEMENT_TIMEOUT_MS: mode.startsWith("deadline") ? "2000" : "15000",
    BUN_RUNTIME_TRANSPILER_CACHE_PATH: "0",
    CALLER_SECRET: "not-for-the-launcher",
    GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: "/dev/null", GIT_ALLOW_PROTOCOL: "", GIT_NO_LAZY_FETCH: "1",
    GIT_NO_REPLACE_OBJECTS: "1",
  };
}

Given("the pinned problem and an offline compatible line configured to {string}", function (mode) {
  prepareImplementation.call(this, mode, false);
});

Given("the pinned problem and the shipped plain-doer entry with an offline launcher", function () {
  prepareImplementation.call(this, "completed", true);
});

When("I implement checkpoint {int} from {string} into {string}", { timeout: 30000 }, function (checkpoint, source, output) {
  this.checkpoint = checkpoint;
  this.starting = resolve(this.cwd, source);
  this.output = resolve(this.cwd, output);
  if (checkpoint === 2) {
    mkdirSync(this.starting, { recursive: true });
    writeFileSync(join(this.starting, "keep.txt"), "Unchanged starting file\n");
    if (this.lineMode === "safe-links") {
      symlinkSync("keep.txt", join(this.starting, "keep-link"));
      mkdirSync(join(this.starting, "settings"));
      writeFileSync(join(this.starting, "settings/default.txt"), "Starting settings\n");
      symlinkSync("settings", join(this.starting, "settings-alias"));
      symlinkSync("settings-alias/../settings-alias/default.txt", join(this.starting, "settings-file"));
    }
  }
  this.result = spawnSync(this.launcher, [
    "implement", "--problem", problem, "--checkpoint", String(checkpoint),
    "--assembly-line", this.lineId, "--source", source, "--output", output,
  ], { cwd: this.cwd, env: this.env, encoding: "utf8", timeout: 25000 });
  assert.ifError(this.result.error);
  assert.equal(this.result.signal, null);
  assert.ok(existsSync(join(this.output, "implementation.json")), this.result.stderr);
  this.index = json(join(this.output, "implementation.json"));
});

When("I request implementation with a supplied link outside the source tree", { timeout: 30000 }, function () {
  const source = join(this.cwd, "empty");
  const outside = join(this.cwd, "outside.txt");
  writeFileSync(outside, "Not part of the supplied source\n");
  symlinkSync("../outside.txt", join(source, "outside-link"));
  this.output = join(this.cwd, "cp1");
  this.result = spawnSync(this.launcher, [
    "implement", "--problem", problem, "--checkpoint", "1",
    "--assembly-line", this.lineId, "--source", source, "--output", this.output,
  ], { cwd: this.cwd, env: this.env, encoding: "utf8", timeout: 25000 });
  assert.ifError(this.result.error);
  assert.equal(this.result.signal, null);
});

Then("implementation rejects the supplied link without launching or writing results", function () {
  assert.equal(this.result.status, 1, this.result.stderr);
  assert.match(this.result.stderr, /unsafe source link "outside-link".*escapes its tree/);
  assert.equal(existsSync(this.lineStarted), false);
  assert.equal(existsSync(this.stop), false);
  assert.equal(existsSync(this.output), false);
  assert.equal(readlinkSync(join(this.cwd, "empty/outside-link")), "../outside.txt");
  assert.equal(readFileSync(join(this.cwd, "outside.txt"), "utf8"), "Not part of the supplied source\n");
});

Then("the line received one private v1 request with the current statement, all declared assets and the supplied source", function () {
  const attempt = join(this.output, this.index.attempt);
  const request = json(join(attempt, "request.json"));
  assert.equal(request.attemptId, this.index.attemptId);
  assert.equal(this.index.catalogRevision, revision);
  assert.equal(this.index.problem, problem);
  assert.equal(this.index.checkpoint, `checkpoint_${this.checkpoint}`);
  assert.equal(this.index.line, this.lineId);
  const git = (...args) => execFileSync("git", [
    "-c", `safe.directory=${this.catalog}`, "-C", this.catalog, ...args,
  ], { env: this.env, maxBuffer: 64 * 1024 * 1024, timeout: 5000 });
  const statement = git("show", `${revision}:${problem}/checkpoint_${this.checkpoint}.md`).toString()
    .replaceAll("%%%ENTRYPOINT:entry_file%%%", "did_he_say_jump.py")
    .replaceAll("%%%ENTRYPOINT:entry_command%%%", "uv run did_he_say_jump.py");
  assert.equal(readFileSync(join(attempt, request.requirements), "utf8"), statement);
  const assets = git("ls-tree", "-rz", "--name-only", revision, "--", `${problem}/sde`).toString()
    .split("\0").filter(Boolean);
  assert.equal(assets.length, 4);
  const assetRoot = join(attempt, request.assets);
  assert.deepEqual(readdirSync(assetRoot), ["sde"]);
  assert.deepEqual(readdirSync(join(assetRoot, "sde")).sort(), assets.map((path) => path.split("/").at(-1)).sort());
  for (const path of assets) {
    assert.match(path, /\/sde\/[^/]+\.csv\.bz2$/);
    assert.equal(sha(readFileSync(join(assetRoot, path.slice(problem.length + 1)))), sha(git("show", `${revision}:${path}`)));
  }
  const start = join(attempt, request.startingFiles);
  assert.deepEqual(readdirSync(start).sort(), readdirSync(this.starting).sort());
  if (this.checkpoint === 2) assert.deepEqual(readFileSync(join(start, "keep.txt")), readFileSync(join(this.starting, "keep.txt")));
});

Then("the completed implementation and attempt evidence are usable after relocation", function () {
  assert.equal(this.result.status, 0, this.result.stderr);
  assert.match(this.result.stdout, /completed implementation/);
  assert.ok(this.result.stdout.includes(this.output));
  const relocated = join(this.root, "relocated");
  renameSync(this.output, relocated);
  this.output = relocated;
  const index = json(join(relocated, "implementation.json"));
  assert.equal(index.lineOutcome, "completed");
  assert.equal(index.controllerFailure, null);
  assert.equal(readFileSync(join(relocated, "source/lib/program.txt"), "utf8"), "New implementation bytes\n");
  const source = join(relocated, "source");
  const entries = this.checkpoint === 1 ? ["lib"] : ["keep.txt", "lib"];
  if (this.lineMode === "safe-links") {
    entries.push("keep-link", "program-link", "settings", "settings-alias", "settings-file", "templates", "default-template");
  }
  assert.deepEqual(readdirSync(source).sort(), entries.sort());
  if (this.lineMode === "safe-links") {
    for (const tree of [source, join(relocated, index.snapshot)]) {
      assert.equal(readlinkSync(join(tree, "keep-link")), "keep.txt");
      assert.equal(readFileSync(join(tree, "keep-link"), "utf8"), "Unchanged starting file\n");
      assert.equal(readlinkSync(join(tree, "program-link")), "lib/local-link");
      assert.equal(readlinkSync(join(tree, "lib/local-link")), "../lib/program.txt");
      assert.equal(readFileSync(join(tree, "program-link"), "utf8"), "New implementation bytes\n");
      assert.equal(readlinkSync(join(tree, "settings-alias")), "settings");
      assert.equal(readFileSync(join(tree, "settings-file"), "utf8"), "Starting settings\n");
      assert.equal(readlinkSync(join(tree, "templates")), "lib/templates/");
      assert.equal(readlinkSync(join(tree, "default-template")), "templates/default.txt");
      assert.equal(readFileSync(join(tree, "templates/default.txt"), "utf8"), "New template\n");
      assert.equal(readFileSync(join(tree, "default-template"), "utf8"), "New template\n");
    }
  }
  if (this.checkpoint === 2) assert.equal(readFileSync(join(relocated, "source/keep.txt"), "utf8"), "Unchanged starting file\n");
  const recordDir = join(relocated, index.evidence);
  const evidence = json(join(recordDir, "attempt.json"));
  assert.equal(evidence.attemptId, index.attemptId);
  assert.equal(evidence.runId, "offline-line");
  assert.equal(evidence.outcome, "completed");
  for (const field of ["elapsedMs", "requested", "observed", "billingBasis", "chargeUsd", "tokens"]) {
    assert.equal(evidence[field], null, `The handoff must preserve the explicit unknown ${field}`);
  }
  const attempt = join(relocated, index.attempt);
  const request = json(join(attempt, "request.json"));
  const linked = (reference) => {
    assert.ok(!reference.startsWith("/"), "Evidence references must be relative");
    const path = realpathSync(join(recordDir, reference));
    assert.ok(path.startsWith(`${relocated}/`), `Reference left the relocated result: ${path}`);
    return path;
  };
  assert.deepEqual(readFileSync(linked(evidence.inputs.requirements)), readFileSync(join(attempt, request.requirements)));
  const assets = linked(evidence.inputs.assets);
  const suppliedAssets = join(attempt, request.assets);
  assert.deepEqual(readdirSync(assets), ["sde"]);
  const assetNames = readdirSync(join(suppliedAssets, "sde")).sort();
  assert.equal(assetNames.length, 4);
  assert.deepEqual(readdirSync(join(assets, "sde")).sort(), assetNames);
  for (const name of assetNames) {
    assert.equal(sha(readFileSync(join(assets, "sde", name))), sha(readFileSync(join(suppliedAssets, "sde", name))));
  }
  const starting = linked(evidence.startingFiles);
  assert.deepEqual(readdirSync(starting), readdirSync(this.starting));
  if (this.checkpoint === 2) {
    assert.deepEqual(readFileSync(join(starting, "keep.txt")), readFileSync(join(this.starting, "keep.txt")));
    if (this.lineMode === "safe-links") {
      assert.equal(readlinkSync(join(starting, "keep-link")), "keep.txt");
      assert.equal(readFileSync(join(starting, "keep-link"), "utf8"), "Unchanged starting file\n");
      assert.equal(readlinkSync(join(starting, "settings-alias")), "settings");
      assert.equal(readlinkSync(join(starting, "settings-file")), "settings-alias/../settings-alias/default.txt");
      assert.equal(readFileSync(join(starting, "settings-file"), "utf8"), "Starting settings\n");
    }
  }
  assert.equal(linked(evidence.snapshot), realpathSync(join(relocated, index.snapshot)));
  assert.ok(statSync(linked(evidence.configuration)).isFile());
  assert.equal(evidence.nativeEvidence.harness, "alternate");
  assert.equal(readFileSync(linked(evidence.nativeEvidence.path), "utf8"), "offline execution record\n");
  assert.equal(json(join(relocated, index.attempt, "result.json")).status, "completed");
});

Then("the laboratory retains the reported {string} and any recovered snapshot as evidence only", function (status) {
  assert.equal(this.result.status, 1, this.result.stderr);
  assert.ok(this.result.stderr.includes(`line ${status}: reported ${status}`));
  assert.ok(this.result.stderr.includes(this.output));
  assert.equal(this.index.lineOutcome, status);
  assert.equal(this.index.controllerFailure, null);
  assert.equal(json(join(this.output, this.index.evidence, "attempt.json")).outcome, status);
  assert.equal(json(join(this.output, this.index.attempt, "result.json")).status, status);
  if (status === "timed_out") {
    assert.equal(readFileSync(join(this.output, this.index.snapshot, "lib/program.txt"), "utf8"),
      "New implementation bytes\n");
  } else {
    assert.equal(this.index.snapshot, null);
  }
  assert.equal(existsSync(join(this.output, "source")), false);
});

Then("implementation stops without publishing source and retains the launcher report and safe partial evidence", function () {
  assert.equal(this.result.status, 1, this.result.stderr);
  assert.match(this.result.stderr, /Invalid attempt evidence/);
  assert.ok(this.result.stderr.includes(this.output));
  assert.equal(this.index.lineOutcome, "completed", "Keep the launcher report separate from controller success");
  assert.deepEqual(this.index.controllerFailures.map(({ kind }) => kind), ["invalid-evidence"]);
  assert.equal(this.index.evidence, null);
  assert.equal(existsSync(join(this.output, "source")), false);
  const attempt = join(this.output, this.index.attempt);
  assert.equal(json(join(attempt, "result.json")).status, "completed");
  assert.ok(existsSync(join(attempt, "output/evidence/configuration.json")));
  assert.equal(existsSync(join(attempt, "output/evidence/attempt.json")), this.lineMode !== "missing-evidence");
  assert.equal(readFileSync(join(this.output, this.index.snapshot, "lib/program.txt"), "utf8"),
    "New implementation bytes\n");
});

Then("the laboratory records both the reported timeout and the snapshot rejection without publishing source", function () {
  assert.equal(this.result.status, 1, this.result.stderr);
  assert.match(this.result.stderr, /line timed_out: reported timed_out; Unusable snapshot/);
  assert.equal(this.index.lineOutcome, "timed_out");
  assert.equal(this.index.lineReason, "reported timed_out");
  assert.deepEqual(this.index.controllerFailures.map(({ kind }) => kind), ["unusable-snapshot"]);
  assert.equal(this.index.snapshot, null);
  assert.equal(existsSync(join(this.output, "source")), false);
  assert.equal(json(join(this.output, this.index.evidence, "attempt.json")).outcome, "timed_out");
  const attempt = join(this.output, this.index.attempt);
  assert.equal(json(join(attempt, "result.json")).status, "timed_out");
  assert.ok(this.index.omitted.includes("output/source/unsafe-link"));
  assert.deepEqual(readdirSync(join(attempt, "output/source")), ["lib"]);
});

Then("the laboratory reports {string} with partial evidence and no observed line outcome", function (reason) {
  assert.equal(this.result.status, 1, this.result.stderr);
  assert.ok(this.result.stderr.includes(`${problem}/checkpoint_1`));
  assert.ok(this.result.stderr.includes(this.output));
  assert.ok(this.result.stderr.includes(reason), this.result.stderr);
  assert.ok(this.index.controllerFailure.includes(reason));
  const expectedKind = {
    missing: "missing-result", malformed: "malformed-result",
    mismatched: "mismatched-result", deadline: "launcher", "deadline-malformed": "launcher",
  }[this.lineMode];
  assert.deepEqual(this.index.controllerFailures.map(({ kind }) => kind), [expectedKind]);
  assert.equal(this.index.lineOutcome, null);
  assert.equal(this.index.snapshot, null);
  assert.equal(existsSync(join(this.output, "source")), false);
  const partialEvidence = join(this.output, this.index.attempt, "output/evidence");
  assert.ok(existsSync(join(partialEvidence, "attempt.json")));
  if (reason === "Controller deadline") {
    assert.match(this.result.stderr, this.lineMode === "deadline-malformed" ? /Malformed result/ : /Missing result\.json/);
    assertLauncherExited(partialEvidence);
  }
});

function assertLauncherExited(evidenceDir) {
  const pid = Number(readFileSync(join(evidenceDir, "launcher.pid"), "utf8"));
  assert.ok(Number.isSafeInteger(pid) && pid > 0);
  assert.throws(() => process.kill(pid, 0), { code: "ESRCH" },
    "The immediate launcher should be gone; this does not check descendants or remote workers");
}

Then("the laboratory retains the reported {string} separately from the controller deadline and publishes no source", function (status) {
  assert.equal(this.result.status, 1, this.result.stderr);
  assert.equal(this.result.stdout, "");
  assert.match(this.result.stderr, /Controller deadline/);
  assert.ok(this.result.stderr.includes(this.output));
  assert.equal(this.index.lineOutcome, status);
  assert.equal(this.index.lineReason, status === "timed_out" ? "reported timed_out" : null);
  assert.match(this.index.controllerFailure, /Controller deadline/);
  assert.deepEqual(this.index.controllerFailures.map(({ kind }) => kind), ["launcher"]);
  assert.equal(existsSync(join(this.output, "source")), false);
  const evidence = join(this.output, this.index.evidence);
  assert.equal(json(join(evidence, "attempt.json")).outcome, status);
  assert.equal(json(join(this.output, this.index.attempt, "result.json")).status, status);
  assert.equal(readFileSync(join(this.output, this.index.snapshot, "lib/program.txt"), "utf8"),
    "New implementation bytes\n");
  assertLauncherExited(evidence);
});

Then("the laboratory retains the reported {string} separately from {string} and publishes no source", function (status, failure) {
  assert.equal(this.result.status, 1, this.result.stderr);
  assert.equal(this.result.stdout, "");
  assert.ok(this.result.stderr.includes(failure), this.result.stderr);
  assert.ok(this.result.stderr.includes(this.output), this.result.stderr);
  assert.equal(this.index.lineOutcome, status);
  const reason = status === "completed" ? null : `reported ${status}`;
  assert.equal(this.index.lineReason, reason);
  assert.ok(this.index.controllerFailure.includes(failure));
  assert.deepEqual(this.index.controllerFailures.map(({ kind }) => kind), ["launcher"]);
  const report = json(join(this.output, this.index.attempt, "result.json"));
  assert.equal(report.status, status);
  assert.equal(report.reason, reason);
  assert.equal(json(join(this.output, this.index.evidence, "attempt.json")).outcome, status);
  if (status === "failed") {
    assert.equal(this.index.snapshot, null);
  } else {
    assert.equal(readFileSync(join(this.output, this.index.snapshot, "lib/program.txt"), "utf8"),
      "New implementation bytes\n");
  }
  assert.equal(existsSync(join(this.output, "source")), false);
});

Then("the inaccessible scratch entries are recorded as omissions without losing readable diagnostics", function () {
  assert.deepEqual(this.index.omitted, ["00-closed-file", "01-closed-dir"]);
  const attempt = join(this.output, this.index.attempt);
  for (const path of this.index.omitted) assert.equal(existsSync(join(attempt, path)), false);
  assert.equal(readFileSync(join(this.output, this.index.evidence, "native.log"), "utf8"),
    "offline execution record\n");
  assert.ok(!readdirSync(this.root).some((name) => name.startsWith("scb-implement-")),
    "Private launcher scratch should be removed after collection");
});

Then("implementation neither grades nor advances checkpoints", function () {
  assert.equal(existsSync(this.stop), false);
  assert.deepEqual(readdirSync(join(this.output, "attempts")), [this.index.attemptId]);
  assert.equal(readFileSync(join(this.output, "launcher.stdout"), "utf8"), "alternate launcher invoked\n");
  const expected = this.checkpoint === 1 ? [] : ["keep.txt"];
  if (this.lineMode === "safe-links") {
    expected.push("keep-link", "settings", "settings-alias", "settings-file");
    assert.equal(readlinkSync(join(this.starting, "keep-link")), "keep.txt");
    assert.equal(readlinkSync(join(this.starting, "settings-alias")), "settings");
    assert.equal(readlinkSync(join(this.starting, "settings-file")), "settings-alias/../settings-alias/default.txt");
    assert.equal(readFileSync(join(this.starting, "settings-file"), "utf8"), "Starting settings\n");
  }
  assert.deepEqual(readdirSync(this.starting).sort(), expected.sort());
  if (this.checkpoint === 2) assert.equal(readFileSync(join(this.starting, "keep.txt"), "utf8"), "Unchanged starting file\n");
  assert.equal(existsSync(join(this.output, "problem-run.json")), false);
});

After(function () {
  if (this.root) rmSync(this.root, { recursive: true, force: true });
});
