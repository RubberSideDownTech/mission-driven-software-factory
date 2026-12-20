const assert = require("node:assert/strict");
const { execFileSync, spawnSync } = require("node:child_process");
const { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, unlinkSync, writeFileSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { delimiter, join, resolve } = require("node:path");
const { After, Given, When, Then } = require("@cucumber/cucumber");
const { parse } = require("yaml");

const launcher = resolve(__dirname, "../../scb");
const catalogPack = require("../../fixtures/catalog-pack.cjs");
const revision = "9cd9ca3a51c3d3e2a99d2488a25baf73a2204451";

function prepareDiscovery(world) {
  world.discoveryDir = mkdtempSync(join(tmpdir(), "scb-problems-"));
  const home = join(world.discoveryDir, "home");
  const bin = join(world.discoveryDir, "bin");
  mkdirSync(home);
  mkdirSync(bin);
  world.discoveryMarker = join(home, "work-started");

  for (const tool of ["fabro", "slop-code", "scb-check", "uv", "docker"]) {
    writeFileSync(join(bin, tool), '#!/bin/sh\n: > "$HOME/work-started"\nexit 1\n', { mode: 0o755 });
  }
  world.discoveryEnv = {
    HOME: home,
    PATH: [bin, process.env.PATH ?? "/usr/bin:/bin"].join(delimiter),
    TMPDIR: world.discoveryDir,
    BUN_RUNTIME_TRANSPILER_CACHE_PATH: "0",
    BUN_INSTALL_CACHE_DIR: join(world.discoveryDir, "bun-cache"),
    GIT_CONFIG_NOSYSTEM: "1",
    GIT_CONFIG_GLOBAL: "/dev/null",
    GIT_NO_LAZY_FETCH: "1",
    GIT_ALLOW_PROTOCOL: "",
  };
}

function prepareCatalog(world) {
  prepareDiscovery(world);
  const repo = join(world.discoveryDir, "catalog");
  execFileSync("git", ["init", "--quiet", "--object-format=sha1", repo], {
    env: world.discoveryEnv, timeout: 10000,
  });
  world.discoveryEnv.SCBENCH_PROBLEMS_PATH = repo;
  return repo;
}

Given("a local copy of the pinned SCB catalog with some problem configs unavailable", function () {
  const repo = prepareCatalog(this);
  const git = (args, input) => execFileSync("git", ["-C", repo, ...args], {
    input, env: this.discoveryEnv, encoding: "utf8", timeout: 10000,
  });
  git(["unpack-objects"], catalogPack());

  const entries = git(["ls-tree", "-z", revision]).split("\0")
    .map((entry) => /^040000 tree ([a-f0-9]{40})\t([a-z0-9_]+)$/.exec(entry))
    .filter(Boolean);
  const exists = (object) => {
    const result = spawnSync("git", ["-C", repo, "cat-file", "-e", object], {
      env: this.discoveryEnv, encoding: "utf8", timeout: 10000,
    });
    assert.ifError(result.error);
    assert.equal(result.signal, null);
    assert.ok(result.status === 0 || result.status === 1 || result.status === 128, result.stderr);
    return result.status === 0;
  };
  assert.ok(entries.some(([, tree]) => !exists(tree)),
    "The fixture must exercise absent problem subtrees");
  this.discoveryRows = [];
  for (const [, , id] of entries) {
    const object = `${revision}:${id}/config.yaml`;
    if (!exists(object)) continue;
    assert.equal(git(["cat-file", "-t", object]), "blob\n");
    const config = parse(git(["show", object]));
    this.discoveryRows.push(`${id}\t${Object.keys(config.checkpoints).length}`);
  }
  this.discoveryRows.sort();
  this.discoveryOmitted = entries.length - this.discoveryRows.length;
  assert.ok(this.discoveryOmitted > 0, "The fixture must exercise unavailable configs");

  const eve = join(repo, "eve_jump_planner");
  mkdirSync(eve);
  writeFileSync(join(eve, "config.yaml"),
    "name: eve_jump_planner\ncheckpoints:\n  checkpoint_1:\n    order: 1\n");
});

Given("the pinned tree still names the forge config, but its blob is unavailable", function () {
  const repo = this.discoveryEnv.SCBENCH_PROBLEMS_PATH;
  const options = { env: this.discoveryEnv, encoding: "utf8", timeout: 10000 };
  const treeArgs = ["-C", repo, "ls-tree", `${revision}:forge`, "--", "config.yaml"];
  const entry = execFileSync("git", treeArgs, options);
  const config = /^100(?:644|755) blob ([a-f0-9]{40})\tconfig\.yaml\n$/.exec(entry);
  assert.ok(config, "The pinned forge subtree must name a config blob");
  assert.ok(this.discoveryRows.some((row) => row.startsWith("forge\t")),
    "The fixture must initially contain the forge config");

  const oid = config[1];
  unlinkSync(join(repo, ".git", "objects", oid.slice(0, 2), oid.slice(2)));
  assert.equal(execFileSync("git", treeArgs, options), entry, "The pinned tree entry must remain");
  const blob = spawnSync("git", ["-C", repo, "cat-file", "-e", oid], options);
  assert.ifError(blob.error);
  assert.equal(blob.signal, null);
  assert.ok(blob.status === 1 || blob.status === 128, "The forge config blob must now be unavailable");

  this.discoveryRows = this.discoveryRows.filter((row) => !row.startsWith("forge\t"));
  this.discoveryOmitted++;
});

Given("no local SCB catalog is configured for discovery", function () {
  prepareDiscovery(this);
});

Given("a local Git repository without the pinned SCB catalog revision", function () {
  prepareCatalog(this);
});

When("the operator requests problem discovery with {string}", function (invocation) {
  const [command, ...args] = invocation.split(/\s+/);
  assert.equal(command, "scb");
  this.discoveryResult = spawnSync(launcher, args, {
    cwd: this.discoveryDir,
    env: this.discoveryEnv,
    encoding: "utf8",
    timeout: 10000,
  });
  assert.ifError(this.discoveryResult.error);
  assert.equal(this.discoveryResult.signal, null);
});

Then("the listing succeeds with the IDs and checkpoint counts of the available pinned configs, including eve_jump_planner with 3 checkpoints", function () {
  assert.equal(this.discoveryResult.status, 0, this.discoveryResult.stderr);
  const rows = this.discoveryResult.stdout.trimEnd().split("\n");
  assert.ok(rows.includes("eve_jump_planner\t3"));
  assert.deepEqual(rows, this.discoveryRows);
});

Then("the listing reports that unavailable configs were omitted", function () {
  assert.match(this.discoveryResult.stderr, new RegExp(`omitted ${this.discoveryOmitted} problem config`));
  assert.match(this.discoveryResult.stderr, /unavailable in the local catalog/);
});

Then("discovery exits with an operational failure and explains how to supply the local catalog", function () {
  assert.equal(this.discoveryResult.status, 1, this.discoveryResult.stderr);
  assert.equal(this.discoveryResult.stdout, "");
  assert.match(this.discoveryResult.stderr, /SCBENCH_PROBLEMS_PATH.*local Git repository/);
});

Then("discovery exits with an operational failure identifying the pinned catalog revision", function () {
  assert.equal(this.discoveryResult.status, 1, this.discoveryResult.stderr);
  assert.equal(this.discoveryResult.stdout, "");
  assert.match(this.discoveryResult.stderr, new RegExp(`local catalog at ${revision}`));
});

Then("discovery rejects the invocation because problem listing takes no arguments", function () {
  assert.equal(this.discoveryResult.status, 2, this.discoveryResult.stderr);
  assert.equal(this.discoveryResult.stdout, "");
  assert.match(this.discoveryResult.stderr, /scb problems takes no arguments/);
});

Then("problem discovery does not launch a worker or grader", function () {
  assert.equal(existsSync(this.discoveryMarker), false);
});

After(function () {
  if (this.discoveryDir) rmSync(this.discoveryDir, { recursive: true, force: true });
});
