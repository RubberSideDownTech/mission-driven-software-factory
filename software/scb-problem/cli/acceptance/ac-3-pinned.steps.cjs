const assert = require("node:assert/strict");
const { execFileSync, spawnSync } = require("node:child_process");
const {
  cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync,
  rmSync, statSync, symlinkSync, writeFileSync,
} = require("node:fs");
const { tmpdir } = require("node:os");
const { delimiter, dirname, join, resolve } = require("node:path");
const { After, Given, Then, When } = require("@cucumber/cucumber");

const lab = resolve(__dirname, "../..");
const stageArchiveLine = require("../../fixtures/stage-archive-line.cjs");
const collections = [
  "782001463429343f090cafdae40781ed6ee16ec250a47d8461445ad943ab68a6",
  "1eb16cb909faba07f442e4b7adef9e605429fcbe402e1cfa61224f659f87fb0d",
  "d82db73a16488cee8ed133a9820d3e0f2071a3b6cd421d399087bd683136fa52",
];
const catalogRevision = "9cd9ca3a51c3d3e2a99d2488a25baf73a2204451";
const evaluatorRevision = "de70a479acce7b565d2d0c772f48d7c881c15510";
const problem = "eve_jump_planner";
const checkpoints = ["checkpoint_1", "checkpoint_2", "checkpoint_3"];
const sourceFiles = ["did_he_say_jump.py", "requirements.txt"];

function json(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}

function catalogGit(world, ...args) {
  const catalog = world.pinnedEnv.SCBENCH_PROBLEMS_PATH;
  return execFileSync("git", ["-C", catalog, "-c", `safe.directory=${catalog}`, ...args], {
    env: world.pinnedEnv, maxBuffer: 32 * 1024 * 1024, timeout: 10_000,
  });
}

function invoke(world, args, timeout) {
  const result = spawnSync(world.pinnedCli, args, {
    cwd: world.pinnedCwd, env: world.pinnedEnv, encoding: "utf8", timeout, killSignal: "SIGKILL",
  });
  assert.ifError(result.error);
  assert.equal(result.signal, null, result.stderr);
  return result;
}

function trial(world, ...parts) {
  return join(world.pinnedCwd, "trial", ...parts);
}

function graderDiagnostics(world) {
  return checkpoints.flatMap((checkpoint) => [
    "evaluation.stderr.log", "quality.stderr.log",
  ].flatMap((name) => {
    const path = trial(world, checkpoint, "grader", name);
    return existsSync(path) ? [`${checkpoint}/${name}:\n${readFileSync(path, "utf8")}`] : [];
  })).join("\n");
}

function checkArchiveSource(world, directory) {
  assert.deepEqual(readdirSync(directory).sort(), sourceFiles);
  for (const name of sourceFiles) {
    const actual = join(directory, name);
    const expected = join(world.pinnedExpectedSource, name);
    assert.deepEqual(readFileSync(actual), readFileSync(expected));
    assert.equal(statSync(actual).mode & 0o777, statSync(expected).mode & 0o777);
  }
}

Given("a pinned offline grader and a catalog launcher that returns only the verified Eve archive", function () {
  assert.equal(process.env.SCB_OFFLINE_GRADER, "1", "Use the provisioned offline grader");
  assert.ok(process.getuid() > 0, "Use the isolated grader UID");
  for (const name of ["SCB_TEST_CATALOG", "SCBENCH_PROBLEMS_PATH", "SCB_ROOT", "SCB_REAL_UV", "SCB_WRITE_GUARD"]) {
    assert.ok(process.env[name], `The provisioned offline grader must set ${name}`);
  }
  const catalog = realpathSync(process.env.SCB_TEST_CATALOG);
  assert.equal(realpathSync(process.env.SCBENCH_PROBLEMS_PATH), catalog);
  const root = this.pinnedRoot = realpathSync(mkdtempSync(join(tmpdir(), "scb-ac3-pinned-")));
  const software = join(root, "software");
  const scratch = join(software, "scb-problem");
  const lines = join(software, "available-assembly-lines");
  const line = join(lines, "archive-line");
  this.pinnedLaunches = join(line, "launches.jsonl");
  this.pinnedCwd = join(root, "operator");
  this.pinnedExpectedSource = join(root, "verified-source");
  this.pinnedCli = join(scratch, "scb");
  const home = join(root, "home");
  const bin = join(root, "bin");
  for (const directory of [
    this.pinnedCwd, this.pinnedExpectedSource, home, bin, line, join(scratch, "node_modules"),
  ]) mkdirSync(directory, { recursive: true });

  for (const tool of ["fabro", "daytona", "docker"]) {
    writeFileSync(join(bin, tool),
      '#!/bin/sh\nprintf "%s\\n" "$0" >> "$0.invoked"\nexit 99\n', { mode: 0o700 });
  }
  this.pinnedBin = bin;
  this.pinnedEnv = {
    HOME: home,
    TMPDIR: root,
    PATH: `${bin}${delimiter}${process.env.PATH ?? "/usr/bin:/bin"}`,
    SCBENCH_PROBLEMS_PATH: catalog,
    SCB_OFFLINE_GRADER: "1",
    BUN_RUNTIME_TRANSPILER_CACHE_PATH: "0",
    GIT_CONFIG_NOSYSTEM: "1",
    GIT_CONFIG_GLOBAL: "/dev/null",
    GIT_ALLOW_PROTOCOL: "",
    GIT_NO_LAZY_FETCH: "1",
  };
  for (const name of ["SCB_ROOT", "SCB_CHECK_VENV", "UV_CACHE_DIR", "SCB_REAL_UV", "SCB_WRITE_GUARD"]) {
    if (process.env[name]) this.pinnedEnv[name] = resolve(process.env[name]);
  }

  cpSync(join(lab, "scb"), this.pinnedCli);
  cpSync(join(lab, "package.json"), join(scratch, "package.json"));
  cpSync(join(lab, "cli"), join(scratch, "cli"), { recursive: true });
  cpSync(join(lab, "../scb-analysis"), join(software, "scb-analysis"), { recursive: true });
  symlinkSync(dirname(require.resolve("yaml/package.json")), join(scratch, "node_modules", "yaml"), "dir");
  const submission = stageArchiveLine(line);
  const catalogFile = join(lines, "catalog.json");
  const shipped = json(join(lab, "../available-assembly-lines/catalog.json"));
  writeFileSync(catalogFile, JSON.stringify({
    ...shipped, "archive-line": { input: "task-request-v1", launcher: "archive-line/launch" },
  }));

  execFileSync("tar", ["-xf", "-", "-C", this.pinnedExpectedSource], {
    input: submission, env: this.pinnedEnv, timeout: 5_000,
  });
  assert.deepEqual(readdirSync(this.pinnedExpectedSource).sort(), sourceFiles);
  assert.equal(readFileSync(join(this.pinnedExpectedSource, "requirements.txt")).length, 0);
});

When("the operator runs the whole Eve problem with that launcher in the pinned grader", { timeout: 155_000 }, function () {
  const result = invoke(this, [
    "run", "--problem", problem, "--assembly-line", "archive-line", "--output", "./trial",
  ], 145_000);
  assert.equal(result.status, 0, [result.stderr, graderDiagnostics(this)].join("\n"));
  assert.match(result.stdout, /Pinned offline grading complete .*problem-run\.json/);
  this.pinnedIndex = json(trial(this, "problem-run.json"));
});

Then("each launch receives its current task, all declared assets and only the preceding graded source", { timeout: 20_000 }, function () {
  const index = this.pinnedIndex;
  assert.equal(index.problem, problem);
  assert.equal(index.assemblyLine, "archive-line");
  assert.equal(index.revision, catalogRevision);
  assert.equal(index.evaluatorRevision, evaluatorRevision);
  assert.equal(index.status, "complete");
  assert.equal(index.evidenceKind, "pinned-offline");
  assert.equal(index.launcherDeadlineMs, 600_000);
  assert.equal(index.launcherDisposalCeilingMs, 120_000);
  assert.deepEqual(index.checkpoints, checkpoints);
  assert.deepEqual(index.results.map(({ checkpoint }) => checkpoint), checkpoints);

  const tree = `${catalogRevision}:${problem}`;
  const assetNames = catalogGit(this, "ls-tree", "-r", "--name-only", "-z", tree, "--", "sde")
    .toString("utf8").split("\0").filter(Boolean);
  assert.equal(assetNames.length, 4);
  const assets = assetNames.map((path) => [path, catalogGit(this, "show", `${tree}/${path}`)]);
  const launches = readFileSync(this.pinnedLaunches, "utf8").trim().split("\n").map(JSON.parse);
  assert.equal(launches.length, 3);
  assert.equal(new Set(launches.map(({ attemptId }) => attemptId)).size, 3);
  for (const [position, row] of index.results.entries()) {
    const [{ attemptId }] = launches.slice(position, position + 1);
    assert.deepEqual(row.attemptIds, [attemptId]);
    const attempt = trial(this, "attempts", attemptId);
    const request = json(join(attempt, "request.json"));
    const statement = catalogGit(this, "show", `${tree}/${row.checkpoint}.md`).toString("utf8")
      .replaceAll("%%%ENTRYPOINT:entry_file%%%", "did_he_say_jump.py")
      .replaceAll("%%%ENTRYPOINT:entry_command%%%", "uv run did_he_say_jump.py");
    assert.equal(readFileSync(join(attempt, request.requirements), "utf8"), statement);
    assert.deepEqual(readdirSync(join(attempt, "input")).sort(), ["assets", "source", "task.md"]);
    assert.deepEqual(readdirSync(join(attempt, request.assets)), ["sde"]);
    assert.equal(readdirSync(join(attempt, request.assets, "sde")).length, 4);
    for (const [path, bytes] of assets) assert.deepEqual(readFileSync(join(attempt, request.assets, path)), bytes);
    const startingSource = join(attempt, request.startingFiles);
    if (position === 0) {
      assert.deepEqual(readdirSync(startingSource), []);
    } else {
      const preceding = index.results[position - 1];
      assert.ok(statSync(trial(this, preceding.evidence, "grader/quality.json")).mtimeMs <=
        statSync(join(attempt, "request.json")).mtimeMs, "Previous scoring must finish before the next request");
      checkArchiveSource(this, startingSource);
      for (const name of sourceFiles) {
        assert.deepEqual(readFileSync(join(startingSource, name)),
          readFileSync(trial(this, preceding.gradedSource, name)));
      }
    }
  }
});

Then("the run retains native SCB verdicts and quality reports for the archived files at all three checkpoints", function () {
  for (const [position, row] of this.pinnedIndex.results.entries()) {
    assert.equal(row.implementation, "completed");
    assert.equal(row.evaluation, "valid");
    assert.equal(row.purpose, "normal");
    assert.equal(row.verdict, `${row.checkpoint}/grader/evaluation.json`);
    const grader = dirname(trial(this, row.verdict));
    assert.deepEqual(json(trial(this, row.submissionManifest)), {
      version: 1, catalogRevision, problem, checkpoint: row.checkpoint, snapshot: "source/",
    });
    assert.equal(row.gradedSource, `${row.checkpoint}/grader/source/`);
    checkArchiveSource(this, trial(this, row.gradedSource));
    const verdict = json(trial(this, row.verdict));
    assert.equal(verdict.schema_version, 1);
    assert.equal(verdict.problem_name, problem);
    assert.equal(verdict.checkpoint_name, row.checkpoint);
    assert.equal(verdict.infrastructure_failure, false);
    assert.equal(verdict.pytest_collected, [11, 19, 31][position]);
    assert.equal(verdict.test_collection_hash, collections[position]);
    assert.equal(verdict.pytest_exit_code, 1);
    assert.ok(Object.keys(verdict.tests).length > 0);
    assert.ok(json(join(grader, "report.json")));
    const quality = json(join(grader, "quality.json"));
    assert.ok(quality && !Array.isArray(quality) && Object.keys(quality).length > 0);
    const tools = json(join(grader, "tools.json"));
    assert.equal(tools.evaluatorRevision, evaluatorRevision);
    assert.deepEqual(tools.scorer, {
      tool: "scb-check", version: "0.1.3", options: ["check", "--report", "--include-all"], scope: "source/",
    });
    const guard = readFileSync(join(grader, "uv-guard.jsonl"), "utf8").trim().split("\n").map(JSON.parse);
    const starts = guard.filter(({ event }) => event === "start");
    assert.ok(starts.some(({ phase }) => phase === "submission"));
    assert.deepEqual(guard.filter(({ event }) => event === "checked").map(({ id }) => id).sort(),
      starts.map(({ id }) => id).sort());
  }
});

Then("offline analysis follows the retained native verdict links without running either stage again", function () {
  const launches = readFileSync(this.pinnedLaunches);
  const evidenceBefore = this.pinnedIndex.results.map(({ verdict }) => {
    const path = trial(this, verdict);
    const guard = join(dirname(path), "uv-guard.jsonl");
    return [path, guard].map((file) => [file, readFileSync(file), statSync(file).mtimeMs]);
  });
  const result = invoke(this, ["analyze", "--run", "./trial", "--output", "./analysis"], 4_000);
  assert.equal(result.status, 0, result.stderr);
  const report = json(join(this.pinnedCwd, "analysis/report.json"));
  assert.equal(report.run.runId, this.pinnedIndex.runId);
  assert.equal(report.run.evaluatorRevision, evaluatorRevision);
  assert.equal(report.run.status, "complete");
  assert.deepEqual(report.checkpoints.map(({ checkpoint }) => checkpoint), checkpoints);
  for (const [position, { verdict }] of report.checkpoints.entries()) {
    const path = this.pinnedIndex.results[position].verdict;
    assert.deepEqual(verdict, {
      indexVersion: 1, selected: true, evaluation: "valid", path, data: json(trial(this, path)),
    });
  }
  assert.deepEqual(readFileSync(this.pinnedLaunches), launches);
  for (const files of evidenceBefore) {
    for (const [file, bytes, mtime] of files) {
      assert.deepEqual(readFileSync(file), bytes);
      assert.equal(statSync(file).mtimeMs, mtime);
    }
  }
});

After("@scb_lab_ac3_pinned", function () {
  if (!this.pinnedRoot) return;
  try {
    if (this.pinnedBin && existsSync(this.pinnedBin)) {
      assert.deepEqual(readdirSync(this.pinnedBin).filter((name) => name.endsWith(".invoked")), []);
    }
  } finally {
    rmSync(this.pinnedRoot, { recursive: true, force: true });
  }
});
