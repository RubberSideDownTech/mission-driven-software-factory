const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const { basename, dirname, join } = require("node:path");
const { createInterface } = require("node:readline");

const [action, ...args] = process.argv.slice(2);
const root = process.env.PLAIN_DOER_FIXTURE_ROOT;
const behavior = process.env.PLAIN_DOER_FIXTURE_BEHAVIOR;
assert.equal(process.env.HOME, join(root, "home"));
assert.equal(process.env.FABRO_SERVER, "http://127.0.0.1:0");
assert.equal(process.env.OPENAI_API_KEY, undefined, "Fabro must not inherit the controller's OpenAI API key");
assert.equal(process.env.PLAIN_DOER_EXECUTION_SECONDS, undefined);
const provisioningFailed = behavior === "fails before a sandbox exists";
const malformedBeforeUpload = behavior === "malformed inspection before uploading";
const malformedAfterWait = behavior === "malformed inspection after a successful wait";
const timeoutBeforeSeal = behavior === "reports timeout before sealing source";
const failedFinalSeal = behavior.endsWith("after the seal fails");
const timeoutAfterSeal = behavior === "reports timeout after sealing source"
  || behavior === "reports timeout after the seal fails";
const waitTimeoutBeforeSeal = behavior === "does not finish waiting";
const mismatchedSealedRun = behavior === "does not finish waiting and reports a different sealed run";
const waitTimeoutAfterSeal = behavior === "does not finish waiting after sealing source"
  || behavior === "does not finish waiting after the seal fails" || mismatchedSealedRun;
const signaledWaitAfterSeal = behavior.startsWith("interrupts the local wait after ");
const failureAfterSeal = behavior === "reports failure after sealing source"
  || behavior === "reports failure with invalid sealed source";
const invalidArtifact = behavior === "reports failure with invalid sealed source"
  || behavior === "completes with invalid sealed source";
const sandboxUnavailable = provisioningFailed || behavior === "never makes a sandbox ready";
const runId = "01ARZ3NDEKTSV4RRFFQ69G5FAV";
const artifact = "plain-doer-source.v1";
const workflowVersion = "01ARZ3NDEKTSV4RRFFQ69G5FAX";
const registrationRefusals = new Map([
  ["the exact missing-environment error", "environment `plain-doer` not found"],
  ["the exact environment_not_found code", "environment_not_found"],
  ["an unclassified not-found error", "404 Not Found: fixture-private-preparation-diagnostic"],
  ["text that only mentions environment_not_found", "environment_not_found: fixture-private-preparation-diagnostic"],
]);
const registeredEnvironments = new Set(registrationRefusals.has(behavior) ? ["transfer-smoke"] : ["plain-doer"]);
const expectedEvidence = process.env.PLAIN_DOER_FIXTURE_EXPECTED_EVIDENCE;
const privateSetting = "fixture-private-submitted-detail";
const cwd = process.cwd();
fs.appendFileSync(join(root, "calls.jsonl"), JSON.stringify({ action, args, cwd }) + "\n");
const worker = join(root, "fixture-worker");
const workerEnv = { PATH: "/usr/bin:/bin" };
const seedStatus = join(root, "seed.status");
const capturedUpload = join(root, "captured-upload");
const captureUpload = process.env.PLAIN_DOER_FIXTURE_CAPTURE_UPLOAD === "1";
const evidenceCase = process.env.PLAIN_DOER_FIXTURE_EVIDENCE === "1";
const interruptController = process.env.PLAIN_DOER_FIXTURE_INTERRUPT_CONTROLLER === "1";
const interruptibleWait = join(root, "controller-wait-entered");
const unsafe = "fixture-unsafe-credential";

function evidenceJournal() {
  return fs.readFileSync(join(expectedEvidence, "execution.jsonl"), "utf8")
    .split("\n").slice(0, -1).map(JSON.parse);
}

function holdWaitOpen() {
  assert.equal(seedExit(), 0, "the task must be seeded before the fixture reports doer observations");
  const release = join(root, "controller-wait-release");
  const deadline = performance.now() + 15_000;
  const pause = new Int32Array(new SharedArrayBuffer(4));
  process.once("exit", () => {
    fs.writeFileSync(join(root, "controller-wait-finished"), "", { flag: "wx", mode: 0o600 });
  });
  fs.writeFileSync(interruptibleWait, "", { flag: "wx", mode: 0o600 });
  while (!fs.existsSync(release) && performance.now() < deadline) Atomics.wait(pause, 0, 0, 20);
  assert.ok(fs.existsSync(release), "test driver did not release the controlled wait");
}

function emitRuntimeEvents() {
  const graph = fs.readFileSync(join(root, "launched.fabro"), "utf8");
  const promptLiteral = graph.match(/^\s*doer \[.*?\bprompt=("(?:[^"\\]|\\.)*")/mu)?.[1];
  assert.ok(promptLiteral);
  const variant = process.env.PLAIN_DOER_FIXTURE_EVIDENCE_VARIANT === "1";
  const effective = "Goal: Implement one supplied task\nRun ID: petri\n\n\n"
    + JSON.parse(promptLiteral) + (variant ? "\n\n" : "\n");
  const session = { SessionStarted: { provider: "openai", model: "gpt-6.2-astra" } };
  const input = text => ({ UserInput: { text, content: [{ type: "text", text }] } });
  const call = tool_name => ({ ToolCallStarted: { tool_name, args: { command: unsafe } } });
  let sequence = 0;
  function custom(value, name = "doer", attempt = 1, id = runId) {
    console.log(JSON.stringify({
      run_id: id, kind: "petri", stream_seq: ++sequence,
      item: { subject: { node: { name }, attempt }, record: { body: { ev: { custom: value } } } },
    }));
  }
  const emit = (event, ...subject) => custom({ event: { event } }, ...subject);
  const offer = (...names) => ({
    kind: "attractor.tools", tools: names.map(name => ({ name, description: unsafe, source: { name: unsafe } })),
  });
  const route = reasoning_effort => ({
    kind: "attractor.fallback.plan",
    routes: [
      { position: 0, provider: "openai-codex", model: "gpt-6-sol", reasoning_effort },
      { position: 1, provider: "openai", model: "gpt-6.2-astra", reasoning_effort: "high" },
    ],
  });
  const otherRun = "01ARZ3NDEKTSV4RRFFQ69G5FAW";
  custom(offer("glob"), "seed");
  custom(offer("apply_patch"), "doer", 2);
  custom(offer("write_file"), "doer", 1, otherRun);
  custom(route("low"), "seed");
  custom(route("minimal"), "doer", 2);
  custom(route("high"), "doer", 1, otherRun);
  emit(session, "seed");
  emit(call("grep"), "seal");
  emit(call("glob"), "doer", 2);
  emit(call("write_file"), "doer", 1, otherRun);
  emit(input(effective), "doer", 2);

  const oversized = process.env.PLAIN_DOER_FIXTURE_OVERSIZED === "1";
  if (behavior === "completes the workflow" || oversized) {
    custom(route("medium"));
    emit(session);
    const offeredOnly = variant ? ["update_plan"] : [];
    custom(offer("shell_command", "read_file", "shell", "shell_command", unsafe, ...offeredOnly));
    emit(input(effective));
    emit(call("shell"));
    emit(call("read_file"));
    emit(call("shell"));
    if (variant) emit(call("shell_command"));
  } else {
    custom(route(unsafe));
    emit({ SessionStarted: { provider: unsafe, model: "fixture-unverified-model" } });
    emit(input(effective.replace("Run ID: petri", `Run ID: ${unsafe}`)));
    emit(input(effective));
  }
  emit(call(unsafe));
  emit({ AssistantOutput: { text: oversized ? unsafe.repeat(120000) : unsafe } });
}

function script(graph, name) {
  const line = graph.split("\n").find(line => line.trimStart().startsWith(`${name} [`));
  const literal = line?.match(/\bscript=("(?:[^"\\]|\\.)*")/)?.[1];
  assert.ok(literal, `missing ${name} script`);
  return JSON.parse(literal);
}

function seedTransport(graph) {
  const command = script(graph, "seed");
  const encoded = command.match(/printf '%s' '([A-Za-z0-9+/=]+)'/)?.[1];
  assert.ok(encoded && encoded.length < 4096, "seed must not embed the task archive");
  const program = Buffer.from(encoded, "base64").toString("utf8");
  const assignment = program.match(/^inbox='(\/tmp\/plain-doer-[0-9a-f]{32})'$/m);
  assert.ok(assignment, "seed must declare a sandbox inbox");
  return { command, encoded, program, assignment: assignment[0], remote: assignment[1] };
}

function localInbox(remote) {
  return join(process.env.TMPDIR, basename(remote));
}

function seedExit() {
  const graph = fs.readFileSync(join(root, "launched.fabro"), "utf8");
  const { command, encoded, program, assignment, remote } = seedTransport(graph);
  const inbox = localInbox(remote);
  assert.ok(fs.statSync(inbox).isDirectory(), "uploads must precede the seed");
  const quotedInbox = "'" + inbox.replaceAll("'", "'\\''") + "'";
  const translated = program.replace(assignment, () => `inbox=${quotedInbox}`);
  const child = spawnSync("/bin/sh", [
    "-c", command.replace(encoded, Buffer.from(translated).toString("base64")),
  ], {
    cwd: worker, env: workerEnv, encoding: "utf8",
    timeout: waitTimeoutBeforeSeal || waitTimeoutAfterSeal ? 1500 : 5000, killSignal: "SIGKILL",
  });
  fs.writeFileSync(join(root, "seed.log"), child.stdout + child.stderr);
  assert.ifError(child.error);
  assert.equal(child.signal, null, child.stderr);
  assert.ok(Number.isInteger(child.status));
  fs.writeFileSync(seedStatus, String(child.status));
  assert.ok(!fs.existsSync(inbox), "seed did not remove the upload inbox");
  return child.status;
}

async function servePreparation() {
  assert.deepEqual(args, ["start", "--no-upgrade-check"]);
  assert.deepEqual(fs.readdirSync(cwd).sort(), ["task.fabro", "workflow.toml"]);
  assert.equal(fs.statSync(cwd).mode & 0o777, 0o700);
  if (evidenceCase) {
    const journal = evidenceJournal();
    const retained = journal.findIndex(event => event.event === "workflow_retained");
    const preparation = journal.findIndex(event => event.event === "command_started" && event.action === "mcp start");
    assert.ok(retained >= 0 && retained < preparation);
  }
  for (let path = cwd; ; path = dirname(path)) {
    assert.ok(!fs.existsSync(join(path, ".git")));
    if (path === dirname(path)) break;
  }
  const files = {
    "workflow.toml": fs.readFileSync("workflow.toml", "utf8"),
    "task.fabro": fs.readFileSync("task.fabro", "utf8"),
  };
  const record = step => fs.appendFileSync(join(root, "rpc.log"), `${step}\n`);
  const respond = (id, result) => console.log(JSON.stringify({ jsonrpc: "2.0", id, result }));
  const lines = createInterface({ input: process.stdin, crlfDelay: Infinity });
  let step = 0;
  for await (const line of lines) {
    const request = JSON.parse(line);
    switch (++step) {
      case 1:
        assert.deepEqual(request, {
          jsonrpc: "2.0", id: 1, method: "initialize",
          params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "plain-doer", version: "1" } },
        });
        record("initialize");
        respond(1, {
          protocolVersion: "2025-06-18", capabilities: { tools: {} },
          serverInfo: { name: "fabro", version: "0.423.0-nightly.0" },
        });
        break;
      case 2:
        assert.deepEqual(request, { jsonrpc: "2.0", method: "notifications/initialized" });
        record("initialized");
        break;
      case 3:
        assert.deepEqual(request, {
          jsonrpc: "2.0", id: 2, method: "tools/call",
          params: {
            name: "fabro_workflow_version_create",
            arguments: { entrypoint: "workflow.toml", files },
          },
        });
        seedTransport(files["task.fabro"]);
        fs.writeFileSync(join(root, "launched.fabro"), files["task.fabro"]);
        fs.writeFileSync(join(root, "launched.toml"), files["workflow.toml"]);
        record("register workflow");
        respond(2, {
          structuredContent: { workflow_version_id: behavior === "returns an invalid version ID" ? "not an ID" : workflowVersion },
          content: [{ type: "text", text: "fixture-private-preparation-diagnostic" }],
        });
        break;
      case 4: {
        assert.deepEqual(request, {
          jsonrpc: "2.0", id: 3, method: "tools/call",
          params: {
            name: "fabro_run_create",
            arguments: {
              runs: [{
                workflow_version_id: workflowVersion, title: "Plain doer task",
                environment_id: "plain-doer", target: { kind: "none" },
                args: { preserve_sandbox: false }, start: false,
              }],
            },
          },
        });
        record("create unstarted titled run");
        if (evidenceCase && behavior === "refuses to allocate a run") {
          respond(3, { isError: true, content: [{ type: "text", text: unsafe }] });
          break;
        }
        const requestedEnvironment = request.params.arguments.runs[0].environment_id;
        if (!registeredEnvironments.has(requestedEnvironment)) {
          const text = registrationRefusals.get(behavior);
          assert.equal(typeof text, "string");
          respond(3, { isError: true, content: [{ type: "text", text }] });
          break;
        }
        const created = {
          run_id: behavior === "returns an invalid run ID" ? "fixture-private-preparation-diagnostic" : runId,
          parent_id: null,
          children_count: 0,
          workflow_version_id: behavior === "returns a mismatched version" ? `${workflowVersion}0` : workflowVersion,
          start_requested: false,
          status: behavior === "returns an already running run" ? "running" : "submitted",
        };
        if (behavior === "returns malformed JSON") {
          console.log('{"fixture-private-preparation-diagnostic":');
        } else {
          respond(3, {
            structuredContent: { runs: behavior === "returns multiple runs" ? [created, created] : [created] },
            content: [{ type: "text", text: "fixture-private-preparation-diagnostic" }],
          });
          if (behavior === "returns a duplicate reply") respond(3, { structuredContent: { runs: [created] } });
        }
        break;
      }
      default:
        record("unexpected request");
        assert.fail("Unexpected preparation request");
    }
  }
  if (step === 4) fs.writeFileSync(join(root, "mcp-closed"), "");
}

function assertRecordedRunId(evidence) {
  const recorded = join(evidence, "run-id");
  const stat = fs.lstatSync(recorded);
  assert.ok(stat.isFile());
  assert.equal(stat.mode & 0o777, 0o600);
  assert.equal(fs.readFileSync(recorded, "utf8"), `${runId}\n`);
}

function assertSubmittedEvidence(evidence) {
  const path = join(evidence, "fabro-submitted.json");
  const stat = fs.lstatSync(path);
  assert.ok(stat.isFile());
  assert.equal(stat.mode & 0o777, 0o600);
  assert.deepEqual(JSON.parse(fs.readFileSync(path, "utf8")), {
    runId,
    workflowVersionId: workflowVersion,
    model: { provider: "openai-codex", name: "gpt-6-sol", reasoningEffort: "medium", fallbacks: {} },
    target: "none",
    environment: {
      id: "plain-doer",
      provider: "daytona",
      network: { mode: "block", allow: [] },
      lifecycle: { preserve: false, stopOnTerminal: true },
      env: {},
    },
    agent: { fabroTools: false, mcps: {} },
    hooks: [],
    cloneEnabled: false,
  });
}

function inspectSubmittedRun() {
  assert.ok(fs.existsSync(join(root, "mcp-closed")), "pre-start inspection must follow MCP closure");
  fs.writeFileSync(join(root, "inspected-before-start"), "", { flag: "wx" });
  if (expectedEvidence) assertRecordedRunId(expectedEvidence);

  const effectiveRun = {
    agent: { fabro_tools: false, mcps: {} },
    hooks: [],
    model: {
      provider: "openai-codex",
      name: "gpt-6-sol",
      controls: { reasoning_effort: "medium" },
      fallbacks: {},
    },
    environment: {
      provider: "daytona",
      network: { mode: "block", allow: [] },
      lifecycle: { preserve: false, stop_on_terminal: true, auto_stop: "10m" },
      env: {},
      labels: { diagnostic: privateSetting },
    },
    clone: { enabled: false },
  };
  const graph = fs.readFileSync(join(root, "launched.fabro"), "utf8");
  const inspected = {
    run_id: runId,
    status: { kind: "submitted", reason: "fixture-private-submitted-detail" },
    run_spec: {
      run_id: runId,
      workflow_version_id: workflowVersion,
      graph_source: behavior === "changes the doer timeout"
        ? graph.replace('doer [shape=box, timeout="5m"', 'doer [shape=box, timeout="6m"')
        : graph,
      target: { kind: "none" },
      settings: { run: effectiveRun },
    },
  };
  const differentId = "01ARZ3NDEKTSV4RRFFQ69G5FAW";
  switch (behavior) {
    case "inherits a paid fallback":
      effectiveRun.model.fallbacks = { openai: "gpt-6-sol" };
      break;
    case "uses a different model provider":
      effectiveRun.model.provider = "openai";
      break;
    case "uses a different model name":
      effectiveRun.model.name = "another-model";
      break;
    case "uses non-medium reasoning effort":
      effectiveRun.model.controls.reasoning_effort = "high";
      break;
    case "omits reasoning effort":
      delete effectiveRun.model.controls.reasoning_effort;
      break;
    case "reports a different run ID":
      inspected.run_id = differentId;
      break;
    case "reports a different run spec ID":
      inspected.run_spec.run_id = differentId;
      break;
    case "reports a different workflow version":
      inspected.run_spec.workflow_version_id = differentId;
      break;
    case "reports the run as already running":
      inspected.status.kind = "running";
      break;
    case "reports a workspace target":
      inspected.run_spec.target.kind = "directory";
      break;
    case "uses a different environment provider":
      effectiveRun.environment.provider = "local";
      break;
    case "injects environment variables":
      effectiveRun.environment.env = { PRESET: privateSetting };
      break;
    case "enables Fabro tools":
      effectiveRun.agent.fabro_tools = true;
      break;
    case "supplies an MCP server":
      effectiveRun.agent.mcps = { unintended: { command: privateSetting } };
      break;
    case "defines a hook":
      effectiveRun.hooks = [{ command: privateSetting }];
      break;
    case "leaves the sandbox running on terminal":
      effectiveRun.environment.lifecycle.stop_on_terminal = false;
      break;
    case "allows an outbound destination":
      effectiveRun.environment.network.allow.push("fixture.example");
      break;
    case "keeps the sandbox":
      effectiveRun.environment.lifecycle.preserve = true;
      break;
    case "enables repository cloning":
      effectiveRun.clone.enabled = true;
      break;
    case "returns multiple inspected runs":
      console.log(JSON.stringify([inspected, inspected]));
      return;
    case "returns non-JSON output":
      console.log("fixture-private-submitted-detail");
      return;
  }
  console.log(JSON.stringify([inspected]));
}

switch (action) {
  case "--version":
    assert.deepEqual(args, []);
    assert.equal(fs.statSync(cwd).mode & 0o777, 0o700);
    console.log("fabro 0.423.0-nightly.0 (526d61b 2026-11-20)");
    break;
  case "mcp":
    servePreparation().catch(error => {
      console.error(error);
      process.stdin.destroy();
      process.exitCode = 1;
    });
    break;
  case "start": {
    assert.deepEqual(args, [runId]);
    assert.ok(fs.existsSync(join(root, "mcp-closed")), "start must follow closure of the MCP session");
    assert.ok(fs.existsSync(join(root, "inspected-before-start")), "start must follow submitted-run inspection");
    if (expectedEvidence) {
      assertRecordedRunId(expectedEvidence);
      assertSubmittedEvidence(expectedEvidence);
      fs.writeFileSync(join(root, "checked-run-id-before-start"), "");
    }
    fs.writeFileSync(join(root, "start-called"), "", { flag: "wx" });
    const graph = fs.readFileSync("task.fabro", "utf8");
    const { remote } = seedTransport(graph);
    if (behavior === "refuses subscription at launch") {
      console.error("Subscription access unavailable: fixture-private-auth-diagnostic");
      process.exitCode = 1;
      break;
    }
    const inbox = localInbox(remote);
    if (!sandboxUnavailable) fs.mkdirSync(inbox, { mode: 0o700 });
    fs.writeFileSync(join(root, "inbox"), inbox);
    fs.writeFileSync(join(root, "remote-inbox"), remote);
    if (!sandboxUnavailable) fs.mkdirSync(worker);
    if (captureUpload) fs.mkdirSync(capturedUpload, { mode: 0o700 });
    break;
  }
  case "sandbox": {
    const [cp, local, target] = args;
    assert.equal(args.length, 3);
    assert.equal(cp, "cp");
    assert.equal(dirname(local), dirname(cwd), "upload must come from private staging");
    const remote = fs.readFileSync(join(root, "remote-inbox"), "utf8");
    const inbox = localInbox(remote);
    const name = basename(target);
    assert.match(name, /^(chunk-(0|[1-9][0-9]*)|ready)$/u);
    assert.equal(target, `${runId}:${remote}/${name}`);
    assert.equal(basename(local), name === "ready" ? "ready" : "chunk");
    const bytes = fs.readFileSync(local);
    assert.ok(bytes.length > 0 && bytes.length <= 1024 * 1024);
    if (sandboxUnavailable) {
      assert.equal(name, "chunk-0");
      assert.ok(!fs.existsSync(inbox));
      process.exitCode = 1;
      break;
    }
    const attempts = join(root, "upload-began");
    if (!fs.existsSync(attempts)) {
      assert.equal(name, "chunk-0");
      fs.writeFileSync(attempts, "");
      process.exitCode = 1;
      break;
    }
    assert.ok(!fs.existsSync(join(inbox, "ready")), "uploads must end at the commit marker");
    assert.deepEqual(fs.readdirSync(worker), [], "only a verified upload can seed the workspace");
    const arrived = fs.readdirSync(inbox);
    if (name === "ready") {
      assert.ok(arrived.length);
      assert.match(bytes.toString("ascii"), /^[0-9a-f]{64}\n$/);
    } else {
      assert.equal(name, `chunk-${arrived.length}`);
      if (behavior === "corrupts the uploaded task" && name === "chunk-0") bytes[0] ^= 1;
    }
    fs.writeFileSync(join(inbox, name), bytes, { flag: "wx", mode: 0o600 });
    if (captureUpload) fs.writeFileSync(join(capturedUpload, name), bytes, { flag: "wx", mode: 0o600 });
    fs.appendFileSync(join(root, "uploaded.jsonl"), JSON.stringify({ name, size: bytes.length }) + "\n");
    break;
  }
  case "wait": {
    assert.deepEqual(args, ["--timeout", process.env.PLAIN_DOER_FIXTURE_WAIT ?? "450", runId]);
    if (evidenceCase) {
      const events = evidenceJournal();
      assert.equal(events[0].event, "attempt_started");
      assert.ok(events.some(event => event.event === "command_started" && event.action === "wait"));
      assert.ok(!fs.existsSync(join(expectedEvidence, "attempt.json")));
      console.error(unsafe);
      if (interruptController) {
        holdWaitOpen();
        break;
      }
    }
    const status = seedExit();
    if (behavior === "corrupts the uploaded task") {
      assert.notEqual(status, 0);
      assert.match(fs.readFileSync(join(root, "seed.log"), "utf8"), /FAILED/);
      assert.deepEqual(fs.readdirSync(worker), []);
      process.exitCode = 1;
      break;
    }
    assert.equal(status, 0, fs.readFileSync(join(root, "seed.log"), "utf8"));
    fs.writeFileSync(join(root, "seeded-source.json"), JSON.stringify(fs.readdirSync(join(worker, "source")).sort()));
    if (waitTimeoutBeforeSeal) {
      setInterval(() => {}, 100);
      break;
    }
    if (behavior === "fails the workflow" || timeoutBeforeSeal) {
      process.exitCode = 1;
      break;
    }
    const oversize = behavior === "exceeds the collection limit";
    const linked = behavior === "produces a linked source entry" || failedFinalSeal;
    assert.ok(behavior === "completes the workflow" || malformedAfterWait || oversize || linked
      || failureAfterSeal || timeoutAfterSeal || waitTimeoutAfterSeal || signaledWaitAfterSeal || invalidArtifact);
    const greeting = process.env.PLAIN_DOER_FIXTURE_GREETING === "1";
    const authored = join(worker, "source", greeting ? "greet.sh" : "fixture-result.bin");
    if (greeting) {
      assert.equal(behavior, "completes the workflow");
      fs.cpSync(join(worker, "source"), join(root, "source-before-greeting"), {
        recursive: true, verbatimSymlinks: true,
      });
      fs.writeFileSync(authored, `#!/bin/sh
set -eu
while IFS= read -r name; do
  printf 'Hello, %s!\\n' "$name"
done
`, { mode: 0o700 });
    } else {
      fs.writeFileSync(authored, Buffer.from([0, 13, 255]));
    }
    if (oversize) fs.truncateSync(authored, 25 * 1024 * 1024);
    if (linked) fs.symlinkSync("fixture-result.bin", join(worker, "source", "linked.bin"));
    const seal = script(fs.readFileSync(join(root, "launched.fabro"), "utf8"), "seal");
    const child = spawnSync("/bin/sh", ["-c", seal], {
      cwd: worker, encoding: "utf8", timeout: 10_000, killSignal: "SIGKILL", env: workerEnv,
    });
    assert.ifError(child.error);
    assert.equal(child.signal, null, child.stderr);
    if (oversize || linked) {
      fs.writeFileSync(join(root, "seal.log"), child.stdout + child.stderr);
      assert.equal(child.status, 1, child.stderr);
      process.exitCode = 1;
    } else {
      assert.equal(child.status, 0, child.stderr);
    }
    if (signaledWaitAfterSeal) process.kill(process.pid, "SIGKILL");
    if (waitTimeoutAfterSeal) setInterval(() => {}, 100);
    if (failureAfterSeal || timeoutAfterSeal) process.exitCode = 1;
    break;
  }
  case "inspect": {
    assert.deepEqual(args, ["--json", runId]);
    if (!fs.existsSync(join(root, "start-called"))) {
      inspectSubmittedRun();
      break;
    }
    const beforeSeed = !fs.existsSync(seedStatus);
    if ((beforeSeed && malformedBeforeUpload) || (!beforeSeed && malformedAfterWait)) {
      console.log('{"status": fixture-private-inspection-output');
      break;
    }
    const sealed = fs.existsSync(join(worker, artifact));
    const activeDoer = interruptController && fs.existsSync(interruptibleWait);
    const kind = beforeSeed || waitTimeoutBeforeSeal || activeDoer ? (provisioningFailed ? "failed" : "running")
      : timeoutBeforeSeal || timeoutAfterSeal ? "timed_out"
      : sealed && !failureAfterSeal ? "succeeded" : "failed";
    const stages = sealed ? { "seal@1": { state: "succeeded" } }
      : fs.existsSync(join(root, "seal.log")) ? { "seal@1": { state: "failed" } } : {};
    console.log(JSON.stringify([{
      run_id: !beforeSeed && mismatchedSealedRun ? "01ARZ3NDEKTSV4RRFFQ69G5FAW" : runId,
      status: { kind, reason: "fixture-private-status-detail" },
      stages,
      ...(evidenceCase ? {
        sandbox: {
          credential: unsafe,
          instance: { provider: "daytona", runtime: { id: unsafe, working_directory: `/${unsafe}` } },
        },
        run_spec: { settings: { model: { name: "fixture-unverified-model" } } },
        conclusion: kind === "succeeded" || activeDoer ? {
          usage: { tokens: { input: 123, output: 45, cache_read: 0, cache_write: 6, reasoning: unsafe } },
          timing: { wall_time_ms: 101, inference_time_ms: 0, tool_time_ms: 9 },
        } : null,
      } : {}),
    }]));
    break;
  }
  case "events":
    assert.deepEqual(args, ["--json", runId]);
    if (!evidenceCase || (interruptController && !fs.existsSync(interruptibleWait))) break;
    if (waitTimeoutBeforeSeal) {
      console.error(unsafe);
      process.exitCode = 1;
    } else {
      emitRuntimeEvents();
    }
    break;
  case "artifact":
    assert.deepEqual(args, ["cp", `${runId}:${artifact}`, ".", "--stage", "seal@1", "--retry", "1"]);
    assert.ok(fs.statSync(join(worker, artifact)).isFile());
    if (invalidArtifact) {
      const traversal = Buffer.from("source/../escaped").toString("base64");
      fs.writeFileSync(join(cwd, artifact), `d\tc291cmNl\nf\t${traversal}\t644\tYQ==\n`);
    } else {
      fs.copyFileSync(join(worker, artifact), join(cwd, artifact));
    }
    break;
  default:
    assert.fail(`Unexpected Fabro command: ${action}`);
}
