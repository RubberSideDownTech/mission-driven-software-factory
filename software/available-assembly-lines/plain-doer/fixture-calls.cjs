const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");

const runId = "01ARZ3NDEKTSV4RRFFQ69G5FAV";

function lifecycleCalls(world) {
  const [version, ...calls] = readFileSync(join(world.fixture, "calls.jsonl"), "utf8")
    .trim().split("\n").map(JSON.parse);
  assert.ok(calls.length > 0);
  const cwd = calls[0].cwd;
  assert.deepEqual(version, { action: "--version", args: [], cwd });
  assert.ok(calls.every(call => call.cwd === cwd));
  assert.equal(calls[0].action, "mcp");

  const wait = calls.findIndex(call => call.action === "wait");
  if (wait < 0) {
    assert.ok(!calls.some(call => call.action === "events"));
    return calls;
  }

  assert.deepEqual(calls.pop(), { action: "events", args: ["--json", runId], cwd });
  const finalInspect = calls.findLastIndex(call => call.action === "inspect");
  assert.ok(finalInspect > wait);
  for (const [index, call] of calls.slice(wait + 1, finalInspect).entries()) {
    assert.deepEqual(call, { action: index % 2 === 0 ? "inspect" : "events", args: ["--json", runId], cwd });
  }
  return [...calls.slice(0, wait + 1), ...calls.slice(finalInspect)];
}

function validate(graph, cwd) {
  const result = spawnSync("fabro", ["validate", "--no-upgrade-check", graph], {
    cwd, env: { HOME: cwd, FABRO_TELEMETRY: "off", PATH: process.env.PATH ?? "" }, encoding: "utf8", timeout: 30_000,
  });
  assert.ifError(result.error);
  assert.equal(result.signal, null);
  assert.equal(result.status, 0, result.stdout + result.stderr);
}

module.exports = { lifecycleCalls, validate };
