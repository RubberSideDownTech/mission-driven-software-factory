const { appendFileSync, mkdirSync, readFileSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");

const directory = process.argv[2];
const request = JSON.parse(readFileSync(join(directory, "request.json"), "utf8"));
mkdirSync(join(directory, "output/source"), { recursive: true });
mkdirSync(join(directory, "output/evidence"));
writeFileSync(join(directory, "output/source/work.txt"), "available work\n");
writeFileSync(join(directory, "output/evidence/config.json"), "{}\n");
writeFileSync(join(directory, "output/evidence/native.json"), "{}\n");
writeFileSync(join(directory, "output/evidence/attempt.json"), JSON.stringify({
  attemptId: request.attemptId,
  runId: readFileSync(join(__dirname, "stop"), "utf8") === "invalid attempt evidence" ? null : "isolated-fixture-run",
  outcome: "timed_out",
  inputs: { requirements: "../../input/task.md", assets: "../../input/assets/" },
  startingFiles: "../../input/source/",
  snapshot: "../source/",
  configuration: "config.json",
  nativeEvidence: { harness: "isolated-fixture", path: "native.json" },
  elapsedMs: null,
  billingBasis: null,
  chargeUsd: null,
  requested: null,
  observed: null,
  tokens: null,
}));
writeFileSync(join(directory, "result.json"), JSON.stringify({
  version: 1, attemptId: request.attemptId, status: "timed_out",
  reason: "fixture line timeout", snapshot: "output/source/", evidence: "output/evidence/",
}));
appendFileSync(join(__dirname, "events"), JSON.stringify({ role: "line" }) + "\n");
process.exitCode = 1;
