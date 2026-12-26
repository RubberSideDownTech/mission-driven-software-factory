import { test, expect } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { validateDump, verifyRemoval } from "../../available-assembly-lines/plain-doer/disposal.ts";
import { resultArtifacts } from "./result.ts";
import { verifySubmission } from "./grade.ts";
import { checkRuntime, installationKiB } from "./setup.ts";

const environment = {
  id: "scb-grader", provider: "daytona", image: { docker: null },
  network: { mode: "block", allow: [] }, env: {}, lifecycle: { preserve: false, stop_on_terminal: true },
};
const config = {
  environment, artifacts: { include: resultArtifacts }, agent: { fabro_tools: false, mcps: {} }, hooks: [], clone: { enabled: false },
  model: { name: null, provider: null, fallbacks: {} },
};
const spec = {
  settings: { run: config }, run_id: "trial", workflow_version_id: "v1",
  graph_source: "script", target: { kind: "none" },
};
test("AC-2: only start a pinned script-only submission in a blocked Daytona environment", () => {
  const verify = (change: object) => verifySubmission(JSON.stringify([{
    run_id: "trial", status: { kind: "submitted" }, run_spec: { ...spec, ...change },
  }]), "trial", "v1", "script");
  verify({});
  for (const altered of [
    { provider: "docker" }, { network: { mode: "block", allow: ["example.org"] } },
    { env: { unexpected: "value" } }, { lifecycle: { preserve: true, stop_on_terminal: true } },
    { image: { docker: "nested" } },
  ]) {
    expect(() => verify({ settings: { run: { ...config, environment: { ...environment, ...altered } } } })).toThrow();
  }
  expect(() => verify({ settings: { run: { ...config, artifacts: { include: ["scb-result.json"] } } } })).toThrow();
  expect(() => verify({ graph_source: "different" })).toThrow();
  expect(() => verify({ settings: { run: { ...config, model: { name: "agent" } } } })).toThrow();
});

test("AC-3: a retained worker is not removed just because the workflow succeeded", () => {
  const directory = mkdtempSync(join(tmpdir(), "release-"));
  try {
    writeFileSync(join(directory, "run.json"), JSON.stringify({
      spec, status: { kind: "succeeded" },
      sandbox: { instance: { provider: "daytona", runtime: { id: "worker" } } },
    }));
    const release = (instance: string) => writeFileSync(join(directory, "events.jsonl"), JSON.stringify({
      run_id: "trial", item: { record: { body: {
        event: "scope.released", instance, provider: "daytona", outcome: "succeeded", retained: true,
      } } },
    }));
    release("different");
    expect(() => validateDump(directory, "trial", "scb-grader")).toThrow();
    release("worker");
    expect(validateDump(directory, "trial", "scb-grader").sandboxId).toBe("worker");
    for (const removed of [[], ["other"], ["trial", "other"]]) {
      expect(() => verifyRemoval(JSON.stringify({ removed, errors: [] }), "trial")).toThrow();
    }
    expect(() => verifyRemoval(JSON.stringify({ removed: ["trial"], errors: ["failed"] }), "trial")).toThrow();
    verifyRemoval(JSON.stringify({ removed: ["trial"], errors: [] }), "trial");
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("AC-3: a matching worker and successful outcome do not cancel a release problem", () => {
  const directory = mkdtempSync(join(tmpdir(), "disposal-"));
  try {
    for (const id of ["plain-doer", "scb-grader"]) {
      for (const kind of ["succeeded", "failed"]) {
        const run = { environment: { ...environment, id } };
        writeFileSync(join(directory, "run.json"), JSON.stringify({
          spec: { run_id: "trial", settings: { run } }, status: { kind },
          sandbox: { instance: { provider: "daytona", runtime: { id: "worker" } } },
        }));
        const event = (problems?: unknown) => JSON.stringify({
          run_id: "trial", item: { record: { body: {
            event: "scope.released", instance: "worker", provider: "daytona", outcome: kind, retained: true, problems,
          } } },
        });
        const inspect = (...records: string[]) => {
          writeFileSync(join(directory, "events.jsonl"), records.join("\n"));
          return validateDump(directory, "trial", id);
        };
        const clean = event();
        const timeout = event(["stop timeout"]);
        for (const records of [[timeout], [clean, clean], [timeout, clean], [event(null)], [event("unknown")],
          [JSON.stringify({ run_id: "trial", item: {} })]]) {
          expect(() => inspect(...records)).toThrow();
        }
        for (const record of [clean, event([])]) {
          expect(inspect(record)).toEqual({ runId: "trial", sandboxId: "worker", status: kind });
        }
      }
    }
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("AC-2: reserve scratch beyond both installation peaks without counting a deleted archive", () => {
  const scratch = 1024 * 1024;
  expect(installationKiB(1025, 1)).toBe(4 + scratch);
  expect(installationKiB(1025, 5)).toBe(7 + scratch);
  expect(installationKiB(444_000_000, 1_530_000)).toBeLessThan(3_145_100);
  expect(installationKiB(444_000_000, 1_700_000)).toBeGreaterThan(3_145_100);
  expect(() => installationKiB(1, Number.MAX_SAFE_INTEGER)).toThrow(/space/);
});

test("AC-3: refuse corrupt startup media before creating a run", () => {
  const directory = mkdtempSync(join(tmpdir(), "media-"));
  try {
    writeFileSync(join(directory, "grade.kib"), "2");
    writeFileSync(join(directory, "grade.tar.xz"), "unexpected");
    writeFileSync(join(directory, "grade.sha256"), "0".repeat(64));
    expect(() => checkRuntime(directory)).toThrow(/changed/);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
