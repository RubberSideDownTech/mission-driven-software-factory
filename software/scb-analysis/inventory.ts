import { createHash } from "node:crypto";
import { asObject, type JsonObject } from "./reconstruction";

export const evaluatorRevision = "de70a479acce7b565d2d0c772f48d7c881c15510";

type Category = "Core" | "Functionality" | "Regression" | "Error";
type Outcome = "passed" | "failed" | "error" | "skipped";
type Bucket = Exclude<Outcome, "error">;
type Target = { problem: string; checkpoint: string };

function requireMatch(matches: unknown, label: string): asserts matches {
  if (!matches) throw new Error(`SCB evidence mismatch: ${label}`);
}

function executionIdentity(node: unknown, current: string) {
  requireMatch(typeof node === "string" && node.trim() === node && !/[\r\n]/.test(node), "execution identifier");
  const match = /^(?:[^:]+\/)?test_(checkpoint_([1-9]\d*))\.py::(.+)$/.exec(node);
  requireMatch(match && Number(match[2]) <= Number(current.slice("checkpoint_".length)), "test origin");
  return { checkpoint: match[1], id: match[3], collected: !node.includes(" ") && !node.startsWith("=") };
}

function category(checkpoint: string, current: string, keywords: unknown): Category {
  requireMatch(Array.isArray(keywords) && keywords.every(word => typeof word === "string"), "test keywords");
  if (checkpoint !== current) return "Regression";
  if (keywords.includes("error")) return "Error";
  if (keywords.includes("regression")) return "Regression";
  return keywords.includes("functionality") ? "Functionality" : "Core";
}

function outcome(test: JsonObject): Outcome {
  const status = test.outcome;
  requireMatch(status === "passed" || status === "failed" || status === "error" || status === "skipped",
    "unsupported test outcome");
  const setup = asObject(test.setup).outcome;
  const call = test.call === undefined ? undefined : asObject(test.call).outcome;
  const consistent = setup === "passed" ? call === status :
    test.call === undefined && ((setup === "failed" && status === "error") || (setup === "skipped" && status === "skipped"));
  requireMatch(consistent && asObject(test.teardown).outcome === "passed", "test phases");
  return status;
}

function inventoryHash(inventory: Map<string, string[]>) {
  const canonical = [...inventory.keys()].sort().map(group => ({
    group,
    ids: inventory.get(group)!.sort((a, b) => Buffer.compare(Buffer.from(a), Buffer.from(b))),
  }));
  const ascii = JSON.stringify(canonical).replace(/[\u007f-\uffff]/g,
    character => "\\u" + character.charCodeAt(0).toString(16).padStart(4, "0"));
  return createHash("sha256").update(ascii).digest("hex");
}

function matchCounts(record: unknown, expected: Record<string, number>, label: string, sparse = false) {
  const actual = asObject(record);
  requireMatch(Object.keys(actual).every(key => Object.hasOwn(expected, key)) &&
    Object.entries(expected).every(([key, count]) => Object.hasOwn(actual, key) ? actual[key] === count : sparse && count === 0),
    label);
}

function matchGroups(record: unknown, expected: Map<string, Map<string, Bucket>>) {
  const groups = asObject(record);
  requireMatch(Object.keys(groups).length === expected.size, "verdict groups");
  for (const [group, remaining] of expected) {
    const buckets = asObject(groups[group]);
    requireMatch(Object.keys(buckets).length === 3, "verdict buckets");
    for (const bucket of ["passed", "failed", "skipped"] as const) {
      const ids = buckets[bucket];
      requireMatch(Array.isArray(ids), "verdict bucket");
      for (const id of ids) {
        requireMatch(typeof id === "string" && remaining.get(id) === bucket, "test identity, category or outcome");
        remaining.delete(id);
      }
    }
    requireMatch(remaining.size === 0, "execution absent from verdict");
  }
}

export function reconcileInventory(verdict: JsonObject, report: JsonObject, target: Target) {
  requireMatch(/^checkpoint_[1-9]\d*$/.test(target.checkpoint) &&
    verdict.schema_version === 1 && verdict.problem_name === target.problem &&
    verdict.checkpoint_name === target.checkpoint && verdict.infrastructure_failure === false,
    "incomplete or mismatched verdict");
  const tests = report.tests;
  requireMatch(Array.isArray(tests) && tests.length > 0, "missing executions");
  const inventory = new Map<string, string[]>();
  const groups = new Map<string, Map<string, Bucket>>();
  const seen = new Set<string>();
  const passed = { Core: 0, Functionality: 0, Regression: 0, Error: 0 };
  const totals = { ...passed };
  const summary = { passed: 0, failed: 0, error: 0, skipped: 0, total: tests.length, collected: tests.length };
  let collected = 0;
  for (const entry of tests) {
    const test = asObject(entry);
    const { checkpoint, id, collected: inInventory } = executionIdentity(test.nodeid, target.checkpoint);
    const identity = checkpoint + "::" + id;
    requireMatch(!seen.has(identity), "duplicate execution");
    seen.add(identity);
    const type = category(checkpoint, target.checkpoint, test.keywords);
    const group = checkpoint + "-" + type;
    const status = outcome(test);
    summary[status]++;
    totals[type]++;
    if (status === "passed") passed[type]++;
    const results = groups.get(group) ?? new Map<string, Bucket>();
    results.set(id, status === "error" ? "failed" : status);
    groups.set(group, results);
    if (inInventory) {
      const ids = inventory.get(group) ?? [];
      ids.push(id);
      inventory.set(group, ids);
      collected++;
    }
  }

  const exit = summary.failed + summary.error > 0 ? 1 : 0;
  requireMatch(report.exitcode === exit && verdict.pytest_exit_code === exit, "pytest exit");
  matchCounts(report.summary, summary, "execution summary", true);
  matchGroups(verdict.tests, groups);
  matchCounts(verdict.pass_counts, passed, "category passes");
  matchCounts(verdict.total_counts, totals, "category totals");
  requireMatch(collected > 0 && verdict.pytest_collected === collected, "collection count");
  requireMatch(verdict.test_collection_hash === inventoryHash(inventory), "collection hash");
  return { collected, executed: tests.length, executionOnly: tests.length - collected };
}
