import { expect, spyOn, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import * as evaluations from "./evaluate.ts";
import * as isolated from "./isolated-grade.ts";
import type { RunMode } from "./launcher-limits.ts";
import * as lines from "./preflight.ts";
import * as problems from "./problems.ts";
import { parseWorkRequest } from "./request.ts";
import * as handoffs from "./run-handoffs.ts";
import { runOffline } from "./run.ts";
import { copySource } from "./source-tree.ts";

type Outcome = "completed" | "timed_out" | "failed" | "no snapshot" | "no response";
type Grading = "0/2" | "2/2" | "interrupted" | "archive failed" | "changed submitted" | "changed retained";

async function trial(outcome: Outcome, grading: Grading, mode: RunMode = "isolated") {
  const root = mkdtempSync(join(tmpdir(), "scb-transition-"));
  const output = join(root, "run");
  const events: string[] = [];
  const settings = {
    SCB_ISOLATED_GRADER: "/synthetic/grader", SCB_OFFLINE_EVALUATOR: "/synthetic/evaluator",
    SCB_ROOT: root, SCB_REAL_UV: "/synthetic/uv", SCB_WRITE_GUARD: "/synthetic/guard",
    SCB_FABRO_DISPOSE: "0",
  };
  const limits = Object.keys(process.env).filter(key => /^SCB_.*_SECONDS$/.test(key));
  const saved = [...Object.keys(settings), ...limits].map(key => [key, process.env[key]] as const);
  function verdict(directory: string) {
    events.push("grade");
    if (grading === "interrupted") throw new Error("grader interrupted");
    handoffs.writeJson(join(directory, "evaluation.json"), { passed: grading === "0/2" ? 0 : 2, total: 2 });
  }
  function retain(source: string, directory: string) {
    mkdirSync(directory, { recursive: true });
    copySource(source, join(directory, "source"));
    verdict(directory);
  }
  const ports = [
    spyOn(lines, "readAssemblyLine").mockReturnValue({ status: "compatible", launcher: "synthetic" }),
    spyOn(problems, "readRunPlan").mockReturnValue({
      ok: true, repo: join(root, "catalog"), checkpoints: ["checkpoint_1", "checkpoint_2"], assets: [],
      statement: checkpoint => ({ original: Buffer.from(checkpoint), resolved: checkpoint }),
    }),
    spyOn(handoffs, "trustedExecutable").mockImplementation(path => ({ path, sha256: "synthetic" })),
    spyOn(handoffs, "launchTask").mockImplementation(async (_, dir, id, task, assets, start, dispatch) => {
      events.push("launch " + task);
      dispatch();
      if (start !== null) {
        events.push("files " + JSON.stringify(readdirSync(start).sort()));
        events.push("from " + readFileSync(join(start, "marker")).toString("hex"));
      }
      if (outcome === "no response") throw new Error("launcher lost");
      const snapshot = join(dir, "snapshot");
      mkdirSync(snapshot);
      writeFileSync(join(snapshot, "marker"), task);
      if (outcome === "completed") return { status: outcome, snapshot, evidence: dir };
      return {
        status: outcome === "failed" ? "failed" : "timed_out", reason: "line stopped", evidence: dir,
        snapshot: outcome === "no snapshot" ? null : snapshot,
      };
    }),
    spyOn(isolated, "stageAttempt").mockReturnValue(() => {}),
    spyOn(isolated, "invokeGrader").mockImplementation((_, request) => {
      retain(request.source, request.output);
      if (grading === "changed submitted") writeFileSync(join(request.source, "marker"), "changed");
      if (grading === "changed retained") writeFileSync(join(request.output, "source", "marker"), "changed");
      return { scorer: {}, quality: join(request.output, "quality.json") };
    }),
    spyOn(isolated, "archiveSubmission").mockImplementation(() => {
      events.push("archive");
      if (grading === "archive failed") throw new Error("archive lost");
    }),
    spyOn(handoffs, "evaluateFixture").mockImplementation((_, directory) => verdict(directory)),
    spyOn(evaluations, "requireOfflineGrader").mockReturnValue(undefined),
    spyOn(evaluations, "evaluate").mockImplementation(request => {
      try {
        retain(request.source, request.output);
        return { code: 0, text: "complete" };
      } catch (error) {
        return { code: 1, text: String(error) };
      }
    }),
  ];
  try {
    for (const key of limits) delete process.env[key];
    Object.assign(process.env, settings);
    const parsed = parseWorkRequest("run", ["--problem", "sample", "--assembly-line", "example", "--output", output]);
    if (!parsed.ok || parsed.request.command !== "run") throw new Error("Invalid synthetic request");
    const reply = await runOffline(parsed.request, mode);
    const index = JSON.parse(readFileSync(join(output, "problem-run.json"), "utf8"));
    const [first, second] = index.results;
    const grade = first.verdict && existsSync(join(output, first.verdict))
      ? JSON.parse(readFileSync(join(output, first.verdict), "utf8")) : null;
    const grades = mode === "isolated"
      ? index.results.flatMap((row: { checkpoint: string }) => {
          const file = join(output, row.checkpoint, "measurement.json");
          return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")).graderAttempts : [];
        })
      : [];
    return { reply, index, first, second, events, grade, grades };
  } finally {
    for (const port of ports) port.mockRestore();
    for (const [key, value] of saved) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    rmSync(root, { recursive: true, force: true });
  }
}

for (const mode of ["isolated", "fixture", "pinned"] as const) {
  test(`AC-5: ${mode} continues from normally graded bytes even after 0/2`, async () => {
    const { reply, index, first, second, events, grade, grades } = await trial("completed", "0/2", mode);
    const archive = mode === "isolated" ? ["archive"] : [];
    expect(events).toEqual(["launch checkpoint_1", "grade", ...archive,
      "launch checkpoint_2", 'files ["marker"]', "from " + Buffer.from("checkpoint_1").toString("hex"),
      "grade", ...archive]);
    expect(reply.code).toBe(0);
    expect(index.status).toBe("complete");
    expect(first).toMatchObject({ purpose: "normal", evaluation: "valid", gradedSource: "checkpoint_1/grader/source/" });
    expect(grade).toEqual({ passed: 0, total: 2 });
    if (mode === "isolated") {
      expect(grades).toHaveLength(2);
      for (const [i, row] of [first, second].entries()) {
        expect(grades[i]).toMatchObject({ status: "completed", submittedSource: { attemptId: row.attemptIds[0] } });
      }
    }
  });

  test(`AC-7: ${mode} stops without a verdict`, async () => {
    const { reply, index, first, second, events } = await trial("completed", "interrupted", mode);
    expect(events).toEqual(["launch checkpoint_1", "grade"]);
    expect(reply.code).toBe(1);
    expect(index.status).toBe("stopped");
    expect(index.reason).toContain("grader interrupted");
    expect(first).toMatchObject({ evaluation: "failed", verdict: null, gradedSource: null });
    expect(second.implementation).toBe("not_started");
  });
}

for (const outcome of ["timed_out", "failed"] as const) {
  test(`AC-6: ${outcome} with a 2/2 diagnostic grade stops`, async () => {
    const { reply, first, second, events, grade, index, grades } = await trial(outcome, "2/2");
    expect(grades).toHaveLength(1);
    expect(grades[0]).toMatchObject({ status: "completed", submittedSource: { attemptId: first.attemptIds[0] } });
    expect(events).toEqual(["launch checkpoint_1", "grade", "archive"]);
    expect(reply.code).toBe(1);
    expect(index.status).toBe("stopped");
    expect(index.reason).toContain(outcome);
    expect(first).toMatchObject({ implementation: outcome, purpose: "diagnostic", evaluation: "valid" });
    expect(grade).toEqual({ passed: 2, total: 2 });
    expect(second.implementation).toBe("not_started");
  });
}

test("AC-6: diagnostic interruption preserves both failures", async () => {
  const { index, first, events } = await trial("timed_out", "interrupted");
  expect(events).toEqual(["launch checkpoint_1", "grade"]);
  expect(index.reason).toContain("timed_out");
  expect(first).toMatchObject({ evaluation: "failed", verdict: null,
    secondaryFailure: { stage: "diagnostic grading", reason: "grader interrupted" } });
});

test("AC-6: a timeout without a snapshot stops before grading", async () => {
  const { index, first, events } = await trial("no snapshot", "2/2");
  expect(events).toEqual(["launch checkpoint_1"]);
  expect(index.reason).toContain("timed_out");
  expect(first.evaluation).toBe("not_started");
});

test("AC-13: a missing response is not a reported timeout", async () => {
  const { first, events } = await trial("no response", "2/2");
  expect(events).toEqual(["launch checkpoint_1"]);
  expect(first).toMatchObject({ implementation: null, evaluation: "not_started", controllerFailure: "launcher lost" });
});

test("AC-13: a valid grade alone cannot release a checkpoint after archive failure", async () => {
  const { reply, first, index, events } = await trial("completed", "archive failed");
  expect(events).toEqual(["launch checkpoint_1", "grade", "archive"]);
  expect(reply.code).toBe(1);
  expect(index.reason).toContain("archive lost");
  expect(first).toMatchObject({ purpose: "normal", evaluation: "valid", submission: null, digest: null });
});

for (const grading of ["changed submitted", "changed retained"] as const) {
  test(`AC-8: even a 2/2 report cannot release a ${grading} source`, async () => {
    const { reply, index, first, second, events, grades } = await trial("completed", grading);
    expect(events).toEqual(["launch checkpoint_1", "grade"]);
    expect(reply.code).toBe(1);
    expect(index.status).toBe("stopped");
    expect(index.reason).toContain(grading === "changed submitted"
      ? "submitted snapshot changed" : "retained graded source does not match");
    expect(first).toMatchObject({ evaluation: "failed", verdict: null, gradedSource: null });
    expect(second.implementation).toBe("not_started");
    expect(grades).toHaveLength(1);
    expect(grades[0]).toMatchObject({ status: "failed", submittedSource: { attemptId: first.attemptIds[0] } });
  });
}
