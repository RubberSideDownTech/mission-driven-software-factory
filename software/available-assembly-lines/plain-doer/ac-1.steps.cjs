const assert = require("node:assert/strict");
const { spawn, spawnSync } = require("node:child_process");
const {
  accessSync, constants, copyFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync,
  readdirSync, realpathSync, renameSync,
  rmSync, statSync, symlinkSync, writeFileSync,
} = require("node:fs");
const { setTimeout: delay } = require("node:timers/promises");
const { tmpdir } = require("node:os");
const { delimiter, dirname, join, resolve } = require("node:path");
const { After, Given, Then, When } = require("@cucumber/cucumber");
const { lifecycleCalls: fixtureCalls, validate } = require("./fixture-calls.cjs");

const catalogDir = resolve(__dirname, "..");
const helper = join(__dirname, "handoff.ts");
const task = "Extend or create a greeting program that greets every name in the supplied data.\n";
const namesPath = "data/names 'and friends'.txt";
const binaryPath = "data/binary 'asset'.bin";
const names = "Ada\nGrace\n";
const program = "#!/bin/sh\nprintf 'Hello!\\n'\n";
const attemptId = "private-greeting-attempt";
const launch = ".plain-doer-launch";
const occupiedOutput = "unrelated caller file at the output path\n";

function run(exe, args, cwd, env = { PATH: process.env.PATH ?? "" }) {
  const result = spawnSync(exe, args, { cwd, env, encoding: "utf8", timeout: 30_000 });
  assert.ifError(result.error);
  assert.equal(result.signal, null, result.stderr);
  return result;
}

function read(path) {
  return readFileSync(path, "utf8");
}

function put(root, path, data, mode = 0o600) {
  const destination = join(root, path);
  mkdirSync(resolve(destination, ".."), { recursive: true });
  writeFileSync(destination, data, { mode });
}

function workspace(world) {
  world.root = mkdtempSync(join(tmpdir(), "plain-doer-ac-1-"));
  world.attempt = join(world.root, "attempt");
}

function invoke(world, args) {
  return run("bun", [helper, ...args], world.root);
}

function seed(world) {
  assert.ok(world.seeded, "seed command has not run");
  return world.seeded;
}

function assertFailure(world, reason) {
  const result = JSON.parse(read(join(world.attempt, "result.json")));
  assert.deepEqual(result, {
    version: 1, attemptId, status: "failed", reason,
    snapshot: null, evidence: "plain-doer-failure/",
  });
  assert.ok(statSync(join(world.attempt, result.evidence)).isDirectory());
}

function greetingRequest(world, state) {
  workspace(world);
  world.startingState = state;
  put(world.attempt, "input/task.md", task);
  if (state !== "a missing asset directory") put(world.attempt, `input/assets/${namesPath}`, names);
  if (state !== "null startingFiles") mkdirSync(join(world.attempt, "input/source"), { recursive: true });
  if (state === "starting files") {
    put(world.attempt, "input/source/greet.sh", program, 0o700);
    put(world.attempt, "input/source/docs/notes.txt", "Preserve this supporting file.\n");
  }
  put(world.attempt, "unrelated.txt", "private caller file\n");
  put(world.root, "earlier-conversation.txt", "private caller conversation\n");
  put(world.attempt, "request.json", JSON.stringify({
    version: 1,
    attemptId,
    requirements: "input/task.md",
    assets: "input/assets/",
    startingFiles: state === "null startingFiles" ? null : "input/source/",
  }));
}

function selected() {
  return JSON.parse(read(join(catalogDir, "catalog.json")))["plain-doer"];
}

function graphStructure(graph) {
  return graph.replace(/"(?:[^"\\]|\\.)*"/gu, '""');
}

function readConfig(world, path) {
  const parsed = run("bun", ["-e",
    "console.log(JSON.stringify(Bun.TOML.parse(await Bun.file(process.argv[1]).text())))",
    path,
  ], world.root);
  assert.equal(parsed.status, 0, parsed.stderr);
  return JSON.parse(parsed.stdout);
}

function configShape(value) {
  if (value === null || typeof value !== "object") return true;
  if (Array.isArray(value)) return value.map(configShape);
  return Object.fromEntries(Object.entries(value).map(([key, child]) => [key, configShape(child)]));
}

function assertOneDoer(graph) {
  const structure = graphStructure(graph);
  assert.equal([...structure.matchAll(/\bshape=box\b/g)].length, 1);
  assert.equal([...structure.matchAll(/\bshape=parallelogram\b/g)].length, 2);
  assert.match(structure, /^\s*doer \[shape=box\b/m);
  const edgeStatements = structure.split("\n").map(line => line.trim()).filter(line => line.includes("->"));
  assert.deepEqual(edgeStatements, ["start -> seed -> doer -> seal -> exit"]);
  assert.match(structure, /^\s*node \[max_retries=0\]/m);
  assert.match(graph, /^\s*doer \[[^\n]*prompt="[^"]*\.plain-doer\/task\.md[^"]*source\/[^"]*assets\/[^"]*test your own work/m);
}

function assertSeedInputs(world) {
  assert.equal(read(join(seed(world), ".plain-doer/task.md")), task);
  assert.deepEqual(readdirSync(join(seed(world), "assets")).sort(),
    world.rawAssetNames ? ["data", "raw-names"] : ["data"]);
  const expected = world.binary ? [namesPath, binaryPath] : [namesPath];
  assert.deepEqual(readdirSync(join(seed(world), "assets", "data")).sort(),
    expected.map(path => path.slice("data/".length)).sort());
  assert.equal(read(join(seed(world), "assets", namesPath)), names);
}

function assertStartingFiles(source) {
  assert.equal(read(join(source, "greet.sh")), program);
  assert.equal(statSync(join(source, "greet.sh")).mode & 0o100, 0o100);
  assert.deepEqual(readdirSync(join(source, "docs")), ["notes.txt"]);
  assert.equal(read(join(source, "docs/notes.txt")), "Preserve this supporting file.\n");
}

function assertBoundary(world, entries) {
  assert.deepEqual(readdirSync(seed(world)).sort(), entries);
  assert.deepEqual(readdirSync(join(seed(world), ".plain-doer")), ["task.md"]);
  for (const privateText of [world.attempt, attemptId, "request.json", "unrelated.txt", "earlier-conversation.txt"]) {
    assert.ok(!world.graph.includes(privateText), `launch graph contains ${privateText}`);
  }
  assert.equal(read(join(world.attempt, "unrelated.txt")), "private caller file\n");
}

After({ tags: "@plain-doer-ac-1" }, function () {
  if (this.root) rmSync(this.root, { recursive: true, force: true });
});

Given(/^a private greeting-task request with (starting files|an empty tree|null startingFiles|a missing asset directory)$/, function (state) {
  greetingRequest(this, state);
});

Given("a private greeting-task request whose asset directory links outside the attempt", function () {
  greetingRequest(this, "a missing asset directory");
  put(this.root, "unrelated/private.txt", "not a task input\n");
  symlinkSync(join(this.root, "unrelated"), join(this.attempt, "input/assets"), "dir");
  this.linkedInputReason = /Expected a real input directory/;
});

Given("a private greeting-task request whose nested asset directory links outside the attempt", function () {
  greetingRequest(this, "starting files");
  put(this.root, "unrelated/private.txt", "not a task input\n");
  symlinkSync(join(this.root, "unrelated"), join(this.attempt, "input/assets/data/linked"), "dir");
  this.linkedInputReason = /Expected a regular, unlinked input file/;
});

Given("its valid request JSON exceeds 64 KiB", function () {
  const path = join(this.attempt, "request.json");
  const original = read(path);
  const padded = `${" ".repeat(64 * 1024)}\n${original}`;
  assert.ok(Buffer.byteLength(padded) > 64 * 1024);
  assert.deepEqual(JSON.parse(padded), JSON.parse(original));
  writeFileSync(path, padded);
});

Given("it supplies a 16 MiB binary asset", function () {
  this.binary = Buffer.alloc(16 * 1024 * 1024);
  for (let i = 0; i < this.binary.length; i++) this.binary[i] = (i ^ (i >>> 12)) & 255;
  put(this.attempt, `input/assets/${binaryPath}`, this.binary);
});

function putRawNames(path) {
  mkdirSync(path);
  const created = run("/bin/sh", ["-eu", "-c", String.raw`
    printf '%s' 'invalid byte contents' > "$(printf 'name-\377.bin')"
    printf '%s' 'literal replacement contents' > "$(printf 'name-\357\277\275.bin')"
  `], path);
  assert.equal(created.status, 0, created.stderr);
  assertRawNames(path);
}

Given("it supplies two distinct asset names that decode to the same UTF-8 text", function () {
  putRawNames(join(this.attempt, "input/assets/raw-names"));
  this.rawAssetNames = true;
});

Given("it supplies two distinct starting filenames that decode to the same UTF-8 text", function () {
  putRawNames(join(this.attempt, "input/source/raw-names"));
  this.rawStartingNames = true;
});

function assertRawNames(path) {
  const listed = spawnSync("/usr/bin/find", [
    ".", "-mindepth", "1", "-maxdepth", "1", "-printf", "%f\\0",
  ], { cwd: path, env: { PATH: "/usr/bin:/bin" }, timeout: 5000 });
  assert.ifError(listed.error);
  assert.equal(listed.status, 0, listed.stderr.toString());
  const invalid = Buffer.from("name-\xff.bin\0", "latin1");
  const literal = Buffer.from("name-\ufffd.bin\0", "utf8");
  assert.equal(invalid.toString("utf8"), literal.toString("utf8"));
  assert.ok(listed.stdout.equals(Buffer.concat([invalid, literal]))
    || listed.stdout.equals(Buffer.concat([literal, invalid])),
  `expected exactly the two distinct filenames; got ${listed.stdout.toString("hex")}`);

  const contents = run("/bin/sh", ["-eu", "-c", String.raw`
    cat -- "$(printf 'name-\377.bin')"
    printf '\n'
    cat -- "$(printf 'name-\357\277\275.bin')"
  `], path);
  assert.equal(contents.status, 0, contents.stderr);
  assert.equal(contents.stdout, "invalid byte contents\nliteral replacement contents");
}

Then("the worker receives both asset names and their respective contents byte for byte", function () {
  assertRawNames(join(seed(this), "assets/raw-names"));
});

Then("both original asset names and contents remain unchanged", function () {
  assertRawNames(join(this.attempt, "input/assets/raw-names"));
});

Then("the worker and returned snapshot preserve both starting filenames and contents byte for byte", function () {
  const { snapshot } = JSON.parse(read(join(this.attempt, "result.json")));
  assertRawNames(join(seed(this), "source/raw-names"));
  assertRawNames(join(this.attempt, snapshot, "raw-names"));
});

Given("an unrelated caller file occupies the usual output path", function () {
  put(this.attempt, "plain-doer-output", occupiedOutput);
  this.outputOccupied = true;
});

Given("the request declares the usual output directory as its starting tree", function () {
  this.startingPath = "plain-doer-output";
  renameSync(join(this.attempt, "input/source"), join(this.attempt, this.startingPath));
  const requestPath = join(this.attempt, "request.json");
  const request = JSON.parse(read(requestPath));
  request.startingFiles = `${this.startingPath}/`;
  writeFileSync(requestPath, JSON.stringify(request));
  this.outputOccupied = true;
});

Given(/^the request names the missing (assets|startingFiles) directory "([^"]+)"$/, function (field, path) {
  assert.ok(!existsSync(join(this.attempt, path)));
  assert.ok(!existsSync(join(this.attempt, "plain-doer-output")));
  const requestPath = join(this.attempt, "request.json");
  const request = JSON.parse(read(requestPath));
  request[field] = path;
  writeFileSync(requestPath, JSON.stringify(request));
  this.missingOutputInput = true;
});

Then("the usual output directory remains absent", function () {
  assert.ok(!existsSync(join(this.attempt, "plain-doer-output")));
});

When("the caller prepares the selected plain-doer handoff offline", function () {
  this.result = invoke(this, ["prepare", "--attempt-dir", this.attempt]);
});

Then("the selected Fabro workflow validates offline and has one doer", { timeout: 65_000 }, function () {
  assert.equal(this.result.status, 0, this.result.stderr);
  assert.match(this.result.stdout, /workflow\.toml \(not run\)/);
  const line = selected();
  assert.equal(line.input, "task-v1");
  const graph = join(catalogDir, line.graph);
  const config = join(catalogDir, line.config);
  const prepared = join(this.attempt, launch);
  for (const path of [graph, join(prepared, "task.fabro")]) validate(path, this.root);
  const actualConfig = join(prepared, "workflow.toml");
  assert.equal(read(actualConfig), read(config));
  const settings = readConfig(this, actualConfig);
  assert.equal(settings.workflow.graph, "task.fabro");
  assert.equal(settings.run.clone.enabled, false);
  assert.equal(settings.run.run_branch.enabled, false);
  const environment = settings.environments[settings.run.environment.id];
  assert.equal(environment.provider, "daytona");
  assert.equal(environment.network.mode, "block");
  assert.equal(environment.lifecycle.preserve, false);
  assert.equal(environment.lifecycle.stop_on_terminal, true);

  this.graph = read(join(prepared, settings.workflow.graph));
  assertOneDoer(this.graph);
});

Then("its seed delivers the greeting requirements and names asset separately from source", function () {
  const script = this.graph.match(/\bscript=("(?:[^"\\]|\\.)*")/);
  assert.ok(script, "prepared workflow lacks its seed command");
  const command = JSON.parse(script[1]);
  this.seeded = join(this.root, "isolated-fixture");
  mkdirSync(this.seeded);
  const result = run("sh", ["-c", command], this.seeded);
  assert.equal(result.status, 0, result.stderr);
  assertSeedInputs(this);
});

Then(/^the authored starting tree contains (the supplied files|nothing)$/, function (contents) {
  const source = join(seed(this), "source");
  if (contents === "nothing") {
    assert.deepEqual(readdirSync(source), []);
  } else {
    assert.deepEqual(readdirSync(source).sort(), ["docs", "greet.sh"]);
    assertStartingFiles(source);
  }
});

Then("no unrelated caller files or attempt metadata cross the boundary", function () {
  assertBoundary(this, [".plain-doer", "assets", "source"]);
});

Then("preparation does not report implementation success", function () {
  assert.ok(!existsSync(join(this.attempt, "result.json")));
});

Then("preparation fails with a readable matching v1 result and no snapshot", function () {
  assert.equal(this.result.status, 1, this.result.stderr);
  assert.match(this.result.stderr, /Cannot prepare or write the private handoff/);
  assertFailure(this, "Cannot prepare or write the private handoff");
  assert.ok(!existsSync(join(this.attempt, launch)));
});

Then("preparation rejects the linked directory with a matching failure result and no launch files", function () {
  assert.equal(this.result.status, 1, this.result.stderr);
  assert.match(this.result.stderr, /Expected a real input directory/);
  assertFailure(this, "Expected a real input directory");
  assert.ok(!existsSync(join(this.attempt, launch)));
  assert.equal(read(join(this.root, "unrelated/private.txt")), "not a task input\n");
});

When("the caller records that worker launch was refused", function () {
  this.result = invoke(this, [
    "record-failure", "--attempt-dir", this.attempt, "--reason", "Worker launch refused",
  ]);
});

Then("the attempt directory contains a matching v1 failure result that cannot be replaced", function () {
  assert.equal(this.result.status, 0, this.result.stderr);
  assert.match(this.result.stdout, /Recorded failure.*result\.json/);
  assertFailure(this, "Worker launch refused");
  const second = invoke(this, [
    "record-failure", "--attempt-dir", this.attempt, "--reason", "Different failure",
  ]);
  assert.equal(second.status, 1);
  assertFailure(this, "Worker launch refused");
  assert.ok(!existsSync(join(this.attempt, launch)));
});

Given("an empty plain-doer caller directory without operational inputs or credentials", function () {
  workspace(this);
});

When(/^the caller asks for (top-level|prepare|record-failure) help$/, function (topic) {
  this.topic = topic;
  const args = topic === "top-level" ? ["--help"] : [topic, "--help"];
  this.result = invoke(this, args);
});

Then("plain-doer helper help describes the action, its inputs and an example, and starts no work", function () {
  assert.equal(this.result.status, 0, this.result.stderr);
  assert.equal(this.result.stderr, "");
  const text = this.result.stdout;
  assert.match(text, /Usage:/);
  assert.match(text, /Exit: 0.*1.*2/);
  switch (this.topic) {
    case "top-level":
      assert.match(text, /Does not launch Fabro or a worker/);
      assert.match(text, /<prepare\|record-failure>/);
      assert.match(text, /Example: bun handoff\.ts prepare --attempt-dir \.\/attempt/);
      break;
    case "prepare":
      assert.match(text, /v1.*handoff/);
      assert.match(text, /Required: --attempt-dir.*request\.json/);
      assert.match(text, /Writes \.plain-doer-launch\/task\.fabro and workflow\.toml/);
      assert.match(text, /Example: bun handoff\.ts prepare --attempt-dir \.\/attempt/);
      break;
    case "record-failure":
      assert.match(text, /already reported failure/);
      assert.match(text, /Required: --attempt-dir.*--reason/);
      assert.match(text, /Writes matching result\.json/);
      assert.match(text, /Example: bun handoff\.ts record-failure --attempt-dir \.\/attempt --reason "Worker launch refused"/);
      break;
    default: assert.fail("Unknown help topic");
  }
  assert.deepEqual(readdirSync(this.root), []);
});

When("the caller requests preparation without an attempt directory", function () {
  this.result = invoke(this, ["prepare"]);
});

Then("the helper identifies the missing argument and starts no work", function () {
  assert.equal(this.result.status, 2);
  assert.match(this.result.stderr, /Missing required --attempt-dir/);
  assert.deepEqual(readdirSync(this.root), []);
});

function parentBun() {
  for (const dir of (process.env.PATH ?? "").split(delimiter)) {
    const candidate = resolve(dir, "bun");
    if (!existsSync(candidate) || !statSync(candidate).isFile()) continue;
    try {
      accessSync(candidate, constants.X_OK);
      return candidate;
    } catch (error) {
      if (error.code !== "EACCES") throw error;
    }
  }
  assert.fail("Bun executable not found on the test runner's PATH");
}

function controlledFabro(world, behavior) {
  world.behavior = behavior;
  copyFileSync(join(catalogDir, "catalog.json"), join(world.root, "catalog.json"));
  cpSync(__dirname, join(world.root, "plain-doer"), { recursive: true });
  world.fixture = join(world.root, "cli-fixture");
  const bin = join(world.fixture, "bin");
  const runtimeBin = join(world.fixture, "runtime-bin");
  const temp = join(world.fixture, "tmp");
  mkdirSync(temp, { recursive: true });
  mkdirSync(runtimeBin, { mode: 0o700 });
  world.fabroScript = `#!${process.execPath}\n${read(join(__dirname, "fabro-process-fixture.cjs"))}`;
  put(bin, "fabro", world.fabroScript, 0o700);
  const home = join(world.fixture, "home");
  mkdirSync(home, { mode: 0o700 });
  const bun = "'" + parentBun().replaceAll("'", "'\\''") + "'";
  put(runtimeBin, "bun", `#!/bin/sh\nexec ${bun} "$@"\n`, 0o700);
  symlinkSync(process.execPath, join(runtimeBin, "node"));
  world.launchEnv = {
    PATH: [bin, runtimeBin, "/usr/bin", "/bin"].join(delimiter),
    TMPDIR: temp,
    HOME: home,
    BUN_RUNTIME_TRANSPILER_CACHE_PATH: "0",
    FABRO_TELEMETRY: "off",
    FABRO_SERVER: "http://127.0.0.1:0",
    PLAIN_DOER_FIXTURE_ROOT: world.fixture,
    PLAIN_DOER_FIXTURE_BEHAVIOR: behavior,
    PLAIN_DOER_WAIT_SECONDS: behavior === "does not finish waiting" ? "3" : "15",
  };
}

Given(/^a controlled Fabro command that (completes the workflow|fails the workflow|does not finish waiting|corrupts the uploaded task|fails before a sandbox exists|never makes a sandbox ready)$/, function (behavior) {
  controlledFabro(this, behavior);
  if (behavior === "never makes a sandbox ready") this.launchEnv.PLAIN_DOER_UPLOAD_SECONDS = "3";
});

Given(/^a controlled Fabro command whose inspection returns malformed JSON (before uploading|after a successful wait)$/, function (phase) {
  this.malformedInspectionPhase = phase;
  controlledFabro(this, `malformed inspection ${phase}`);
});

Given("a controlled Fabro command whose worker produces source beyond the collection limit", function () {
  controlledFabro(this, "exceeds the collection limit");
});

Given("a controlled Fabro command whose worker produces a linked source entry", function () {
  controlledFabro(this, "produces a linked source entry");
});

Given("the caller has an archive default that excludes the names asset directory", function () {
  this.launchEnv.TAR_OPTIONS = "--exclude=assets/data";
});

Given("the controlled command retains the upload for an offline replay", function () {
  this.launchEnv.PLAIN_DOER_FIXTURE_CAPTURE_UPLOAD = "1";
});

function launchTask(world, args, runChild = run) {
  const line = JSON.parse(read(join(world.root, "catalog.json")))["plain-doer"];
  assert.equal(line.input, "task-v1");
  assert.equal(line.launcher, "plain-doer/launch");
  const expected = join(world.fixture, "bin", "fabro");
  const candidates = world.launchEnv.PATH.split(delimiter).map(dir => join(dir, "fabro")).filter(existsSync);
  assert.deepEqual(candidates, [expected], "Only the controlled Fabro command may be on the launcher PATH");
  assert.equal(realpathSync(expected), expected);
  accessSync(expected, constants.X_OK);
  assert.ok(read(expected) === world.fabroScript, "Controlled Fabro command changed");
  return runChild(join(world.root, line.launcher), args, world.root, world.launchEnv);
}

When("the caller invokes the catalog launcher with only the attempt directory", { timeout: 35_000 }, async function () {
  const help = launchTask(this, ["--help"]);
  assert.equal(help.status, 0, help.stderr);
  assert.match(help.stdout, /From the directory containing the assembly-line catalog\.json:/);
  const example = help.stdout.match(/^Example: (.+)$/m)?.[1];
  assert.equal(example, "./plain-doer/launch ./attempt");
  assert.ok(!existsSync(join(this.fixture, "calls.jsonl")), "help started Fabro");
  this.launchHelp = help.stdout;
  assert.match(help.stdout, /PLAIN_DOER_WAIT_SECONDS[\s\S]*integer seconds from 1 up to the default/);
  const args = this.attempt === join(this.root, "attempt") ? example.split(" ").slice(1) : [this.attempt];
  this.result = await launchTask(this, args, this.runAttemptChild);
});

Then(/^the launcher automatically leaves a matching (completed|failed|timed_out) v1 result(?: with retained evidence and (a link to retrievable source|a reason no source was collected))?$/, function (status, sourceOutcome) {
  const expectedExit = status === "completed" ? 0 : 1;
  assert.equal(this.result.status, expectedExit, this.result.stdout + this.result.stderr);
  const resultPath = join(this.attempt, "result.json");
  const result = JSON.parse(read(resultPath));
  assert.deepEqual(Object.keys(result).sort(), ["attemptId", "evidence", "reason", "snapshot", "status", "version"]);
  assert.equal(result.version, 1);
  assert.equal(result.attemptId, attemptId);
  assert.equal(result.status, status);
  if (status === "completed") {
    assert.equal(this.result.stdout, `Completed: ${resultPath}\n`);
    assert.equal(this.result.stderr, "");
  } else {
    assert.equal(this.result.stdout, "");
    assert.equal(this.result.stderr, `${result.reason}: ${resultPath}\n`);
  }
  if (sourceOutcome === "a link to retrievable source") assert.equal(typeof result.snapshot, "string");
  if (sourceOutcome === "a reason no source was collected") {
    assert.equal(result.snapshot, null);
    assert.match(result.reason, /\S/);
  }
  if (this.outputOccupied || this.missingOutputInput) {
    assert.match(result.evidence, /^plain-doer-output-[A-Za-z0-9]+\/evidence\/$/);
  }
  else assert.equal(result.evidence, "plain-doer-output/evidence/");
  const output = dirname(result.evidence);
  const execution = JSON.parse(read(join(this.attempt, result.evidence, "execution.json")));
  assert.ok(execution.elapsedMs >= 0);
  if (status === "completed") {
    assert.equal(result.reason, null);
    assert.equal(result.snapshot, `${output}/source/`);
    const source = join(this.attempt, result.snapshot);
    const hasStartingFiles = this.startingState === "starting files";
    const entries = hasStartingFiles ? ["docs", "fixture-result.bin", "greet.sh"] : ["fixture-result.bin"];
    if (this.rawStartingNames) entries.push("raw-names");
    assert.deepEqual(readdirSync(source).sort(), entries);
    assert.deepEqual(readFileSync(join(source, "fixture-result.bin")), Buffer.from([0, 13, 255]));
    if (hasStartingFiles) assertStartingFiles(source);
  } else {
    assert.equal(result.snapshot, null);
    const expectedReason = status === "timed_out"
      ? this.behavior === "never makes a sandbox ready"
        ? /^Fabro (?:task upload|sandbox cp|inspect) exceeded its controller time limit$/
        : /wait exceeded its controller time limit/
      : ["exceeds the collection limit", "produces a linked source entry"].includes(this.behavior)
        ? /^Fabro source collection failed at seal; no source snapshot collected$/
        : this.malformedInspectionPhase
          ? /^Fabro inspection returned malformed JSON$/
          : this.startingState === "a missing asset directory" || this.missingOutputInput
            ? /Cannot prepare or write the private handoff/
            : /unsuccessful run/;
    assert.match(result.reason, this.linkedInputReason ?? expectedReason);
    assert.ok(!existsSync(join(this.attempt, output, "source")));
  }
  assert.ok(!existsSync(join(this.attempt, launch)));
});

Then("the launcher stops at the unusable inspection without exposing its raw output", function () {
  const resultText = read(join(this.attempt, "result.json"));
  const result = JSON.parse(resultText);
  const executionText = read(join(this.attempt, result.evidence, "execution.json"));
  const { commands } = JSON.parse(executionText);
  assert.deepEqual(commands.at(-1), { action: "inspect", exitCode: 0, timedOut: false });
  assert.doesNotMatch(resultText + executionText + this.result.stdout + this.result.stderr,
    /fixture-private-inspection-output/);

  const calls = fixtureCalls(this);
  const actions = calls.map(call => call.action);
  assert.equal(actions.at(-1), "inspect");
  assert.ok(!actions.includes("artifact"));
  assert.ok(!existsSync(dirname(calls[0].cwd)), "private staging was not removed");
  if (this.malformedInspectionPhase === "before uploading") {
    assert.deepEqual(actions, ["mcp", "inspect", "start", "sandbox", "inspect"]);
    assert.ok(!existsSync(join(this.fixture, "uploaded.jsonl")));
    assert.ok(!existsSync(join(this.fixture, "seed.status")));
  } else {
    assert.deepEqual(actions.slice(-2), ["wait", "inspect"]);
    assert.deepEqual(commands.at(-2), { action: "wait", exitCode: 0, timedOut: false });
    assert.ok(existsSync(join(this.fixture, "fixture-worker", "plain-doer-source.v1")));
  }
});

Then("the launcher checks run status while the first upload is unavailable", function () {
  const calls = fixtureCalls(this);
  const actions = calls.map(call => call.action);
  assert.deepEqual(actions.slice(0, 5), ["mcp", "inspect", "start", "sandbox", "inspect"]);
  if (this.behavior === "fails before a sandbox exists") {
    assert.equal(actions.length, 5, "the launcher retried after observing a terminal failure");
  } else {
    assert.ok(actions.length > 5, "the launcher did not retry while the run was still active");
    assert.deepEqual(actions.slice(3), actions.slice(3).map((_, i) => i % 2 ? "inspect" : "sandbox"));
  }
  const firstTarget = calls[3].args[2];
  assert.match(firstTarget, /\/chunk-0$/);
  assert.ok(calls.filter(call => call.action === "sandbox").every(call => call.args[2] === firstTarget));
  assert.ok(!existsSync(join(this.fixture, "fixture-worker")));
  assert.ok(!existsSync(join(this.fixture, "uploaded.jsonl")));
  assert.deepEqual(readdirSync(this.launchEnv.TMPDIR), []);
});

Then("Fabro was called from private non-Git staging with only the selected one-doer workflow", { timeout: 35_000 }, function () {
  const calls = fixtureCalls(this);
  const firstWait = calls.findIndex(call => call.action === "wait");
  assert.ok(firstWait >= 7);
  assert.deepEqual(calls.slice(0, 6).map(call => call.action), ["mcp", "inspect", "start", "sandbox", "inspect", "sandbox"]);
  const uploads = [calls[3], ...calls.slice(5, firstWait)];
  assert.ok(uploads.every(call => call.action === "sandbox"));
  assert.equal(uploads[0].args[2], uploads[1].args[2], "initial lookup failure should retry the first chunk");
  assert.match(uploads.at(-1).args[2], /\/ready$/);
  const expected = ["wait", "inspect"];
  if (this.behavior === "completes the workflow") expected.push("artifact");
  assert.deepEqual(calls.slice(firstWait).map(call => call.action), expected);
  const cwd = calls[0].cwd;
  assert.ok(cwd.startsWith(`${this.launchEnv.TMPDIR}/`));
  assert.ok(calls.every(call => call.cwd === cwd));
  assert.ok(!existsSync(dirname(cwd)), "private staging was not removed");
  const inbox = read(join(this.fixture, "inbox"));
  assert.equal(dirname(inbox), this.launchEnv.TMPDIR);
  assert.ok(!existsSync(inbox), "worker did not remove the upload inbox");
  const graph = join(this.fixture, "launched.fabro");
  validate(graph, this.root);
  const config = join(this.fixture, "launched.toml");
  assert.equal(read(config), read(join(catalogDir, selected().config)));
  if (this.behavior === "completes the workflow") {
    const artifactRequest = calls.find(call => call.action === "artifact").args[1];
    const artifactName = artifactRequest.slice(artifactRequest.indexOf(":") + 1);
    assert.deepEqual(readConfig(this, config).run.artifacts.include, [artifactName]);
  }
  this.graph = read(graph);
  assertOneDoer(this.graph);
  const advertisedMiB = this.launchHelp.match(/(\d+) MiB after encoding/)?.[1];
  const sealLine = this.graph.split("\n").find(line => line.trimStart().startsWith("seal ["));
  const sealBytes = sealLine?.match(/; limit=(\d+);/)?.[1];
  assert.ok(advertisedMiB && sealBytes, "help and the launched seal must specify a source collection limit");
  assert.equal(Number(sealBytes), Number(advertisedMiB) * 1024 * 1024,
    "the launched seal must enforce the advertised encoded source limit");
});
Then("the worker receives the greeting requirements and names asset separately from authored source, without unrelated caller files or attempt metadata", function () {
  this.seeded = join(this.fixture, "fixture-worker");
  assertSeedInputs(this);
  assertBoundary(this, this.behavior === "completes the workflow"
    ? [".plain-doer", "assets", "plain-doer-source.v1", "source"] : [".plain-doer", "assets", "source"]);
});

Then("the staged workflow and configuration declare no host hooks", function () {
  const statements = graphStructure(this.graph).split("\n").map(line => line.trim()).filter(Boolean);
  assert.deepEqual(statements, [
    "digraph PlainDoer {",
    'graph [goal="", on_failure="", default_fidelity=""]',
    "node [max_retries=0]",
    "start [shape=Mdiamond]",
    'seed [shape=parallelogram, timeout="", script=""]',
    'doer [shape=box, timeout="", prompt=""]',
    'seal [shape=parallelogram, timeout="", script=""]',
    "exit [shape=Msquare]",
    "start -> seed -> doer -> seal -> exit",
    "}",
  ], "unexpected staged graph declaration; no host hooks are allowed");

  const settings = readConfig(this, join(this.fixture, "launched.toml"));
  assert.deepEqual(configShape(settings), {
    _version: true,
    workflow: { graph: true },
    run: {
      model: { provider: true, name: true, controls: { reasoning_effort: true }, fallbacks: {} },
      agent: { fabro_tools: true },
      environment: { id: true },
      clone: { enabled: true },
      run_branch: { enabled: true },
      artifacts: { include: [true] },
    },
    environments: {
      "plain-doer": {
        provider: true,
        network: { mode: true },
        lifecycle: { preserve: true, stop_on_terminal: true },
      },
    },
  }, "unexpected staged config declaration; no host hooks are allowed");
});

Then("the launched workflow starts with the supplied files", function () {
  assert.deepEqual(JSON.parse(read(join(this.fixture, "seeded-source.json"))), ["docs", "greet.sh"]);
  assertStartingFiles(join(seed(this), "source"));
});

Then("the launched workflow starts with nothing in source", function () {
  assert.deepEqual(JSON.parse(read(join(this.fixture, "seeded-source.json"))), []);
});

Then("the worker receives the binary asset byte for byte at its supplied asset path", function () {
  const received = readFileSync(join(seed(this), "assets", binaryPath));
  assert.equal(received.length, 16 * 1024 * 1024);
  assert.ok(received.equals(this.binary), "binary asset differs after upload");
  const uploaded = read(join(this.fixture, "uploaded.jsonl")).trim().split("\n").map(line => JSON.parse(line));
  const chunks = uploaded.slice(0, -1);
  assert.ok(chunks.length > 16);
  assert.ok(chunks.every(chunk => chunk.size <= 1024 * 1024));
  assert.equal(uploaded.at(-1).name, "ready");
});

Then("the worker seed waits without extracting until the complete upload is committed", { timeout: 16_000 }, async function () {
  const line = this.graph.split("\n").find(line => line.trimStart().startsWith("seed ["));
  const literal = line?.match(/\bscript=("(?:[^"\\]|\\.)*")/)?.[1];
  assert.ok(literal, "launched graph is missing its seed script");
  const command = JSON.parse(literal);
  const encoded = command.match(/printf '%s' '([A-Za-z0-9+/=]+)'/)?.[1];
  assert.ok(encoded, "launched seed is missing its receiving program");
  const program = Buffer.from(encoded, "base64").toString("utf8");
  const assignment = program.match(/^inbox='\/tmp\/plain-doer-[0-9a-f]{32}'$/m)?.[0];
  assert.ok(assignment, "receiving program is missing its sandbox inbox");

  const replay = mkdtempSync(join(this.root, "rendezvous-"));
  const worker = join(replay, "worker");
  const inbox = join(replay, "inbox");
  const captured = join(this.fixture, "captured-upload");
  mkdirSync(worker, { mode: 0o700 });
  const quotedInbox = "'" + inbox.replaceAll("'", "'\\''") + "'";
  const child = spawn("/bin/sh", ["-c", program.replace(assignment, () => `inbox=${quotedInbox}`)], {
    cwd: worker, env: { PATH: "/usr/bin:/bin" }, stdio: ["ignore", "ignore", "pipe"],
  });
  let diagnostics = "";
  let exited = false;
  child.stderr.setEncoding("utf8");
  child.stderr.on("data", text => { diagnostics += text; });
  child.on("error", error => { diagnostics += String(error); });
  const closed = new Promise(resolve => {
    child.once("close", (code, signal) => {
      exited = true;
      resolve({ code, signal });
    });
  });
  const closeWithin = ms => Promise.race([closed, delay(ms, null, { ref: false })]);
  const assertWaiting = () => {
    assert.ok(!exited && child.exitCode === null && child.signalCode === null,
      `seed exited before the upload was committed: ${diagnostics}`);
    assert.ok(existsSync(inbox), "seed removed the inbox before commit");
    assert.deepEqual(readdirSync(worker), [], "seed extracted files before commit");
  };

  try {
    const deadline = performance.now() + 3_000;
    while (!existsSync(inbox) && !exited && performance.now() < deadline) await delay(20);
    assertWaiting();

    const chunks = readdirSync(captured).filter(name => name.startsWith("chunk-"));
    assert.ok(chunks.length > 0, "no upload chunks were captured");
    assert.deepEqual(readdirSync(inbox), []);
    for (const name of chunks) copyFileSync(join(captured, name), join(inbox, name));

    const longerThanReceiverPollMs = 1_250;
    await delay(longerThanReceiverPollMs);
    assertWaiting();
    copyFileSync(join(captured, "ready"), join(inbox, "ready"));

    assert.deepEqual(await closeWithin(4_000), { code: 0, signal: null }, diagnostics);
    assert.ok(!existsSync(inbox), "seed did not remove its inbox");
    this.seeded = worker;
    assertSeedInputs(this);
    assertBoundary(this, [".plain-doer", "assets", "source"]);
    assert.deepEqual(readdirSync(join(worker, "source")).sort(), ["docs", "greet.sh"]);
    assertStartingFiles(join(worker, "source"));
  } finally {
    if (!exited) {
      child.kill("SIGTERM");
      if (await closeWithin(2_000) === null) {
        child.kill("SIGKILL");
        assert.ok(await closeWithin(2_000), "could not stop the offline receiving seed");
      }
    }
  }
});

Then("the worker starts no doer and extracts no task files", function () {
  assert.deepEqual(readdirSync(join(this.fixture, "fixture-worker")), []);
  assert.ok(!existsSync(join(this.fixture, "seeded-source.json")));
  const calls = fixtureCalls(this);
  assert.equal(calls.filter(call => call.action === "start").length, 1);
  assert.ok(!calls.some(call => call.action === "artifact"));
  assert.notEqual(Number(read(join(this.fixture, "seed.status"))), 0);
});

Then("the seal reports that source exceeds the advertised limit", function () {
  assert.match(read(join(this.fixture, "seal.log")), /Source artifact exceeds 32 MiB encoded limit/);
  assert.ok(!existsSync(join(this.fixture, "fixture-worker", "plain-doer-source.v1")));
  assert.ok(!fixtureCalls(this).some(call => call.action === "artifact"));
});

Then("the seal rejects the linked source entry without reporting an oversized tree", function () {
  assert.match(read(join(this.fixture, "seal.log")), /Cannot encode the complete source tree/);
  assert.doesNotMatch(read(join(this.fixture, "seal.log")), /32 MiB|encoded limit/);
  const result = JSON.parse(read(join(this.attempt, "result.json")));
  assert.doesNotMatch(result.reason, /32 MiB|encoded limit|oversiz/i);
  assert.ok(!existsSync(join(this.fixture, "fixture-worker", "plain-doer-source.v1")));
  assert.ok(!fixtureCalls(this).some(call => call.action === "artifact"));
});

Then("the unrelated caller file is unchanged", function () {
  assert.equal(read(join(this.attempt, "plain-doer-output")), occupiedOutput);
});

Then("the declared inputs remain unchanged", function () {
  assert.equal(read(join(this.attempt, "input/task.md")), task);
  assert.equal(read(join(this.attempt, "input/assets", namesPath)), names);
  if (this.binary) {
    assert.ok(readFileSync(join(this.attempt, "input/assets", binaryPath)).equals(this.binary));
  }
  const source = join(this.attempt, this.startingPath ?? "input/source");
  if (this.startingState === "null startingFiles") {
    assert.ok(!existsSync(source));
  } else if (this.startingState === "an empty tree") {
    assert.deepEqual(readdirSync(source), []);
  } else {
    assert.equal(this.startingState, "starting files");
    assert.deepEqual(readdirSync(source).sort(),
      this.rawStartingNames ? ["docs", "greet.sh", "raw-names"] : ["docs", "greet.sh"]);
    assertStartingFiles(source);
    if (this.rawStartingNames) assertRawNames(join(source, "raw-names"));
  }
});

Then("the launcher made no Fabro calls", function () {
  assert.ok(!existsSync(join(this.fixture, "calls.jsonl")));
  assert.deepEqual(readdirSync(this.launchEnv.TMPDIR), []);
});

Then("no worker workspace was created and the linked caller file is unchanged", function () {
  assert.ok(!existsSync(join(this.fixture, "fixture-worker")));
  assert.equal(read(join(this.root, "unrelated/private.txt")), "not a task input\n");
});

function callerTree(path) {
  const stat = statSync(path);
  const entries = stat.isDirectory()
    ? readdirSync(path).sort().map(name => [name, callerTree(join(path, name))])
    : readFileSync(path);
  return { mode: stat.mode, entries };
}

When(/^the caller asks for launcher help (by itself|after an attempt argument)$/, function (position) {
  const args = position === "by itself" ? ["--help"] : ["./attempt", "--help"];
  if (position === "after an attempt argument") assert.ok(existsSync(join(this.attempt, "request.json")));
  this.beforeHelp = callerTree(this.root);
  this.result = launchTask(this, args);
});

Then("launcher help explains the invocation and result without changing caller files", function () {
  assert.equal(this.result.status, 0, this.result.stderr);
  assert.equal(this.result.stderr, "");
  assert.match(this.result.stdout, /From the directory containing the assembly-line catalog\.json:/);
  assert.match(this.result.stdout, /Example: \.\/plain-doer\/launch \.\/attempt/);
  assert.match(this.result.stdout, /TMPDIR[\s\S]*outside both the attempt directory and any Git worktree/);
  assert.match(this.result.stdout, /32 MiB after encoding[\s\S]*fails source collection/);
  assert.match(this.result.stdout, /stdout prints "Completed: " and the result\.json path[\s\S]*stderr prints the reason and the result\.json path/);
  assert.match(this.result.stdout, /request\.json[\s\S]*startingFiles[\s\S]*result\.json/);
  assert.match(this.result.stdout, /No empty, "\." or "\.\." components,\s+leading "\.\/", backslashes/);
  assert.match(this.result.stdout, /directory\s+path may end with one "\/"/);
  assert.match(this.result.stdout, /Reserved first components: request\.json, result\.json, \.plain-doer-launch, plain-doer-failure\./);
  assert.match(this.result.stdout, /Exit: 0[\s\S]*1 = operational failure or timeout[\s\S]*2 = invalid/);
  assert.deepEqual(callerTree(this.root), this.beforeHelp);
});

When("the caller invokes the catalog launcher without arguments", function () {
  this.result = launchTask(this, []);
});

Then("the launcher identifies the missing attempt directory", function () {
  assert.equal(this.result.status, 2);
  assert.match(this.result.stderr, /Expected one attempt directory/);
  assert.equal(this.result.stdout, "");
  assert.deepEqual(readdirSync(this.root).sort(), ["catalog.json", "cli-fixture", "plain-doer"]);
});

When("the caller chooses a two-hour doer limit and then launches a fresh independent attempt without settings", { timeout: 70_000 }, function () {
  this.limits = [];
  for (const selected of [true, false]) {
    const attempt = join(this.root, selected ? "long" : "independent");
    cpSync(this.attempt, attempt, { recursive: true });
    delete this.launchEnv.PLAIN_DOER_WAIT_SECONDS;
    if (selected) {
      this.launchEnv.PLAIN_DOER_EXECUTION_SECONDS = "7200";
      this.launchEnv.PLAIN_DOER_FIXTURE_WAIT = "7560";
    } else {
      delete this.launchEnv.PLAIN_DOER_EXECUTION_SECONDS;
      delete this.launchEnv.PLAIN_DOER_FIXTURE_WAIT;
    }
    const launched = launchTask(this, [attempt]);
    assert.equal(launched.status, 0, launched.stderr);
    const graph = join(this.fixture, "launched.fabro");
    validate(graph, this.root);
    const result = JSON.parse(read(join(attempt, "result.json")));
    const { limits } = JSON.parse(read(join(attempt, result.evidence, "configuration.json")));
    this.limits.push({ ...limits, graph: read(graph) });
    for (const entry of readdirSync(this.fixture)) {
      if (!["bin", "runtime-bin", "tmp", "home"].includes(entry)) rmSync(join(this.fixture, entry), { recursive: true });
    }
  }
});

Then("the registered workflows and retained limits show two hours and then five minutes", function () {
  const [long, independent] = this.limits;
  assert.match(long.graph, /doer \[shape=box, timeout="7200s"/);
  assert.equal(long.executionSeconds, 7200);
  assert.match(independent.graph, /doer \[shape=box, timeout="5m"/);
  assert.equal(independent.executionSeconds, 300);
});

Then("each controller allows for the doer and final sealing", function () {
  assert.deepEqual(this.limits.map(({ waitMs, fabroWaitSeconds }) => [waitMs, fabroWaitSeconds]),
    [[7500000, 7560], [390000, 450]]);
});

When("the caller chooses a one-minute doer limit and a two-minute post-upload watchdog", { timeout: 35_000 }, function () {
  this.launchEnv.PLAIN_DOER_EXECUTION_SECONDS = "60";
  this.launchEnv.PLAIN_DOER_WAIT_SECONDS = "120";
  this.launchEnv.PLAIN_DOER_FIXTURE_WAIT = "420";
  this.result = launchTask(this, [this.attempt]);
});

Then("the registered workflow limits the doer to one minute and the evidence records both limits", { timeout: 35_000 }, function () {
  assert.equal(this.result.status, 0, this.result.stderr);
  const graph = join(this.fixture, "launched.fabro");
  validate(graph, this.root);
  assert.match(read(graph), /doer \[shape=box, timeout="60s"/);
  const result = JSON.parse(read(join(this.attempt, "result.json")));
  const { limits } = JSON.parse(read(join(this.attempt, result.evidence, "configuration.json")));
  assert.equal(limits.executionSeconds, 60);
  assert.equal(limits.waitMs, 120000);
  assert.equal(limits.fabroWaitSeconds, 420);
});

When("the caller chooses {string} as the doer execution seconds", function (value) {
  this.launchEnv.PLAIN_DOER_EXECUTION_SECONDS = value;
  this.result = launchTask(this, [this.attempt]);
});

Then("the launcher reports the invalid execution limit without calling Fabro", function () {
  assert.equal(this.result.status, 1);
  assert.match(this.result.stderr, /PLAIN_DOER_EXECUTION_SECONDS must be an integer from 1 to 86400/);
  assert.ok(!existsSync(join(this.fixture, "calls.jsonl")));
});
