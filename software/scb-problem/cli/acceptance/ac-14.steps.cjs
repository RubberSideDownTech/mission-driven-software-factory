const assert = require("node:assert/strict");
const { execFileSync, spawnSync } = require("node:child_process");
const {
  accessSync, chmodSync, constants, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync,
  readdirSync, rmSync, symlinkSync, unlinkSync, writeFileSync,
} = require("node:fs");
const { tmpdir } = require("node:os");
const { delimiter, dirname, join, resolve } = require("node:path");
const { After, Given, Then, When } = require("@cucumber/cucumber");

const launcher = resolve(__dirname, "../../scb");
const shippedCatalog = resolve(__dirname, "../../../available-assembly-lines/catalog.json");
const catalogPack = require("../../fixtures/catalog-pack.cjs");
const revision = "9cd9ca3a51c3d3e2a99d2488a25baf73a2204451";
const examples = {
  implement: "--problem eve_jump_planner --checkpoint 1 --assembly-line plain-doer --source ./empty --output ./cp1",
  evaluate: "--problem eve_jump_planner --checkpoint 1 --source ./empty --output ./grade",
  run: "--problem eve_jump_planner --assembly-line plain-doer --output ./trial",
};

Given("a preflight workspace with the pinned SCB configs and an empty readable source directory", function () {
  const root = this.preflightRoot = mkdtempSync(join(tmpdir(), "scb-preflight-"));
  const home = join(root, "home");
  const bin = join(root, "bin");
  const cwd = this.preflightCwd = join(root, "cwd");
  const repo = join(root, "catalog");
  for (const dir of [home, bin, cwd, join(cwd, "empty"), join(cwd, "closed")]) mkdirSync(dir);
  writeFileSync(join(cwd, "file"), "Not a source directory.\n");
  for (const tool of ["fabro", "slop-code", "scb-check", "uv", "docker"]) {
    writeFileSync(join(bin, tool), '#!/bin/sh\n: > "$HOME/work-started"\nexit 1\n', { mode: 0o755 });
  }
  const env = this.preflightEnv = {
    HOME: home,
    PATH: [bin, process.env.PATH ?? "/usr/bin:/bin"].join(delimiter),
    TMPDIR: root,
    SCBENCH_PROBLEMS_PATH: repo,
    BUN_RUNTIME_TRANSPILER_CACHE_PATH: "0",
    BUN_INSTALL_CACHE_DIR: join(root, "bun-cache"),
    GIT_CONFIG_NOSYSTEM: "1",
    GIT_CONFIG_GLOBAL: "/dev/null",
    GIT_ALLOW_PROTOCOL: "",
    GIT_NO_LAZY_FETCH: "1",
  };
  execFileSync("git", ["init", "--quiet", "--object-format=sha1", repo], { env, timeout: 10000 });
  execFileSync("git", ["-C", repo, "unpack-objects"], { env, input: catalogPack(), timeout: 10000 });

  mkdirSync(join(repo, "eve_jump_planner"));
  writeFileSync(join(repo, "eve_jump_planner", "config.yaml"),
    "name: eve_jump_planner\ncheckpoints: {checkpoint_4: {order: 4}}\n");
  preparePreflightCli(this);
});

function preparePreflightCli(world) {
  const software = join(world.preflightRoot, "cli-copy", "software");
  const problem = join(software, "scb-problem");
  const lines = join(software, "available-assembly-lines");
  mkdirSync(lines, { recursive: true });
  mkdirSync(join(problem, "node_modules"), { recursive: true });
  mkdirSync(join(software, "scb-analysis"));
  cpSync(launcher, join(problem, "scb"));
  cpSync(resolve(__dirname, "../../package.json"), join(problem, "package.json"));
  cpSync(resolve(__dirname, ".."), join(problem, "cli"), { recursive: true });
  const analysis = resolve(__dirname, "../../../scb-analysis");
  for (const file of readdirSync(analysis).filter(name => name.endsWith(".ts"))) {
    cpSync(join(analysis, file), join(software, "scb-analysis", file));
  }
  symlinkSync(dirname(require.resolve("yaml/package.json")), join(problem, "node_modules", "yaml"), "dir");
  world.preflightCatalog = join(lines, "catalog.json");
  const catalog = JSON.parse(readFileSync(shippedCatalog, "utf8"));
  catalog.incompatible = { input: "other-task" };
  writeFileSync(world.preflightCatalog, JSON.stringify(catalog));
  world.preflightLauncher = join(problem, "scb");
}

Given("the preflight assembly-line catalog lists no compatible line", function () {
  const catalog = JSON.parse(readFileSync(this.preflightCatalog, "utf8"));
  const incompatibleEntries = Object.entries(catalog)
    .filter(([, entry]) => entry.input !== "task-v1" && entry.input !== "task-request-v1");
  writeFileSync(this.preflightCatalog, JSON.stringify(Object.fromEntries(incompatibleEntries)));
});

Given("a compatible assembly line is listed in the preflight workspace", function () {
  const catalog = JSON.parse(readFileSync(this.preflightCatalog, "utf8"));
  const line = join(dirname(this.preflightCatalog), "fixture-line");
  mkdirSync(line);
  catalog["fixture-line"] = { input: "task-request-v1", launcher: "fixture-line/launch" };
  writeFileSync(this.preflightCatalog, JSON.stringify(catalog));
  this.preflightLineMarker = join(this.preflightRoot, "line-started");
  const marker = this.preflightLineMarker.replaceAll("'", "'\\''");
  writeFileSync(join(line, "launch"), `#!/bin/sh\n: > '${marker}'\nexit 1\n`, { mode: 0o755 });
  this.preflightLineLauncher = join(line, "launch");
  assert.ok(existsSync(this.preflightLineLauncher), "The fixture launcher must be installed");
});

Given("the listed launcher is not executable", function () {
  chmodSync(this.preflightLineLauncher, 0o600);
});

Given("the listed launcher resolves outside the catalog", function () {
  const outside = join(this.preflightRoot, "outside-launcher");
  renameSync(this.preflightLineLauncher, outside);
  symlinkSync(outside, this.preflightLineLauncher);
});

Then("preflight reports an unavailable launcher with exit 1", function () {
  assert.equal(this.preflightResult.status, 1, this.preflightResult.stderr);
  assert.match(this.preflightResult.stderr, /Catalog launcher "fixture-line\/launch" is unavailable/);
});

Given("the pinned tree still names the config for {string} but its blob is unavailable", function (problem) {
  const repo = this.preflightEnv.SCBENCH_PROBLEMS_PATH;
  const options = { env: this.preflightEnv, encoding: "utf8", timeout: 10000 };
  const git = (...args) => execFileSync("git", ["-C", repo, ...args], options);
  const treeArgs = ["ls-tree", `${revision}:${problem}`, "--", "config.yaml"];
  const entry = git(...treeArgs);
  const config = /^100(?:644|755) blob ([a-f0-9]{40})\tconfig\.yaml\n$/.exec(entry);
  assert.ok(config, "The pinned tree must name a config blob for the requested problem");

  const oid = config[1];
  unlinkSync(join(repo, ".git", "objects", oid.slice(0, 2), oid.slice(2)));
  assert.equal(git(...treeArgs), entry, "Removing the blob must leave the pinned tree entry intact");
  const probe = spawnSync("git", ["-C", repo, "cat-file", "-e", oid], options);
  assert.ifError(probe.error);
  assert.equal(probe.signal, null);
  assert.ok(probe.status === 1 || probe.status === 128, "The pinned config blob must be unavailable");
});

Given("the preflight workspace has no configured local SCB catalog", function () {
  delete this.preflightEnv.SCBENCH_PROBLEMS_PATH;
});

function invoke(world, args, { help = false } = {}) {
  if (args.includes("./closed")) {
    const path = world.preflightClosed = join(world.preflightCwd, "closed");
    chmodSync(path, 0);
    assert.throws(() => accessSync(path, constants.R_OK | constants.X_OK), { code: "EACCES" },
      "This scenario requires the isolated unprivileged test UID");
  }
  const result = world.preflightResult = spawnSync(world.preflightLauncher, args, {
    cwd: world.preflightCwd, env: world.preflightEnv, encoding: "utf8", timeout: 10000,
  });
  assert.ifError(result.error);
  assert.equal(result.signal, null);
  if (!help) assert.equal(result.stdout, "");
}

When("the operator appends help to the advertised {string} example", function (command) {
  invoke(this, [command, ...examples[command].split(" "), "--help"], { help: true });
});

Then("preflight help exits successfully without a configured catalog", function () {
  const { status, stderr, stdout } = this.preflightResult;
  assert.equal(status, 0, stderr);
  assert.equal(stderr, "");
  assert.ok(stdout.trim());
});

Then("preflight help for {string} distinguishes exit 2 from exit 1", function (command) {
  const help = this.preflightResult.stdout.replace(/\s+/g, " ");
  if (command === "implement") {
    assert.match(help, /Exit status: 0 for help or completed implementation, 1 if validation cannot complete, the launcher is unavailable, or implementation stops without completion\. Invalid input, including an unsupported or incompatible line ID, exits 2\./);
  } else {
    assert.equal(command, "run");
    assert.match(help, /1 if validation could not complete, execution is unavailable or the run stopped; 2 for invalid input/);
  }
});

When("the operator requests {string} with {string} and its value omitted", function (command, flag) {
  const args = examples[command].split(" ");
  const index = args.indexOf(flag);
  assert.notEqual(index, -1);
  args.splice(index, 2);
  invoke(this, [command, ...args]);
});

When("the operator requests laboratory work with {string}", function (invocation) {
  const [command, ...args] = invocation.split(/\s+/);
  assert.equal(command, "scb");
  invoke(this, args);
});

When("the operator follows the advertised empty-source evaluation example", function () {
  invoke(this, ["evaluate", "--help"], { help: true });
  const { status, stderr, stdout } = this.preflightResult;
  assert.equal(status, 0, stderr);
  assert.equal(stderr, "");
  const help = stdout.replace(/\s+/g, " ");
  assert.ok(help.includes(revision), "Help must identify the pinned catalog used by this workspace");
  assert.match(help, /Set SCBENCH_PROBLEMS_PATH to the read-only gabeorlanski\/scb-problems checkout/);
  assert.match(help, /create an empty source .* with mkdir \.\/empty\./);
  assert.match(help, /SCB_OFFLINE_GRADER=1 .* does not create isolation/);
  assert.match(help, /1 if the grading environment is unavailable or grading cannot complete; 2 for an invalid invocation or input\./);

  const example = /^Example with empty source:\n  (scb [^\n]+)$/m.exec(stdout);
  assert.ok(example, "Help must advertise how to grade without a previous implementation");
  assert.equal(example[1],
    "scb evaluate --problem eve_jump_planner --checkpoint 1 --source ./empty --output ./grade1");

  invoke(this, example[1].split(/\s+/).slice(1));
});

Then("evaluation reports an unavailable offline grader rather than invalid input", function () {
  assert.equal(this.preflightResult.status, 1, this.preflightResult.stderr);
  assert.match(this.preflightResult.stderr, /Requires a pre-isolated offline non-root grader/);
});

Then("preflight rejects the request with exit 2 and identifies {string}", function (input) {
  assert.equal(this.preflightResult.status, 2, this.preflightResult.stderr);
  assert.ok(this.preflightResult.stderr.includes(input), this.preflightResult.stderr);
});

Then("preflight reports that the request is valid but execution is unavailable", function () {
  assert.equal(this.preflightResult.status, 1, this.preflightResult.stderr);
  assert.match(this.preflightResult.stderr, /request validated, but execution is not available/);
});

Then("preflight reports a pinned catalog failure for {string} with exit 1", function (problem) {
  const { status, stderr } = this.preflightResult;
  assert.equal(status, 1, stderr);
  assert.ok(stderr.includes(`Cannot validate request for --problem ${JSON.stringify(problem)}`), stderr);
  assert.ok(stderr.includes(`local catalog at ${revision}`), stderr);
  assert.doesNotMatch(stderr, /Unsupported --problem/);
});

Then("preflight reports an operational failure identifying SCBENCH_PROBLEMS_PATH", function () {
  assert.equal(this.preflightResult.status, 1, this.preflightResult.stderr);
  assert.match(this.preflightResult.stderr, /SCBENCH_PROBLEMS_PATH.*local Git repository/);
});

Then("preflight starts no worker or grader and creates no results", function () {
  if (this.preflightLineMarker) {
    assert.equal(existsSync(this.preflightLineMarker), false, "The catalog launcher must not be invoked");
  }
  assert.deepEqual(readdirSync(this.preflightEnv.HOME), []);
  assert.deepEqual(readdirSync(this.preflightCwd).sort(), ["closed", "empty", "file"]);
  assert.deepEqual(readdirSync(join(this.preflightCwd, "empty")), []);
});

After(function () {
  if (this.preflightClosed) chmodSync(this.preflightClosed, 0o700);
  if (this.preflightRoot) rmSync(this.preflightRoot, { recursive: true, force: true });
});
