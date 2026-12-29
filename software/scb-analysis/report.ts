import { createHash } from "node:crypto";
import { accessSync, constants, readFileSync, realpathSync, statSync } from "node:fs";
import { dirname, isAbsolute, join, relative, sep } from "node:path";
import { summarizeUsage } from "./usage";
import { sourceDigest } from "./source-tree";
import { checkSubmission } from "./submission";
import { reconcileInventory } from "./inventory";
import { catalogRevision, evaluatorRevision } from "./pins";
import { checkpointQuality, summarizeQuality, unavailableQuality } from "./quality";
import { checkpointCorrectness, summarizeCorrectness } from "./correctness";
import { decodeLauncherResult, type LauncherResult } from "./launcher-result";
import { isWithin } from "./paths";
import { asObject, measurementMismatch, planReconstruction, type JsonObject, type VerdictSelection } from "./reconstruction";

type PlannedCheckpoint = ReturnType<typeof planReconstruction>["checkpoints"][number];

type JsonObservation =
  | { data: JsonObject; unavailable?: never }
  | { data: null; unavailable: string };

type LinkedObject = { path: string } & JsonObservation;

type VerdictObservation =
  | (Extract<VerdictSelection, { selected: true }> & JsonObservation)
  | (Extract<VerdictSelection, { selected: false }> & { data?: never; unavailable?: never });

type EvidenceLocation = { path: string } | { unavailable: string };
type TextObservation = { source: string } | { unavailable: string };
const missingEvidence = { unavailable: "File missing or unreadable." };

function parseIndex(source: string): JsonObject {
  try {
    return asObject(JSON.parse(source));
  } catch {
    throw new Error("problem-run.json is not a JSON object.");
  }
}

function overlap(a: string, b: string): boolean {
  return isWithin(a, b) || isWithin(b, a);
}

function childPath(directory: string, name: string): string {
  return directory.endsWith(sep) ? `${directory}${name}` : `${directory}${sep}${name}`;
}

class PackageReader {
  constructor(private readonly root: string) {}

  private location(path: string, base?: string): EvidenceLocation {
    if (isAbsolute(path) || path.includes("\0")) {
      throw new Error("Evidence paths must be relative to the retained package.");
    }

    let current = this.root;
    const relativePath = base === undefined ? path : childPath(base, path);
    try {
      for (const component of relativePath.split(sep)) {
        if (!statSync(current).isDirectory()) return missingEvidence;
        if (component === ".." || component === ".") {
          accessSync(current, constants.X_OK);
          if (component === "..") current = dirname(current);
        } else if (component !== "") {
          current = realpathSync(join(current, component));
        }
        if (!isWithin(this.root, current)) {
          throw new Error(`Evidence path leaves the retained package: ${path}`);
        }
      }
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code === "ENOENT" || code === "ENOTDIR") return missingEvidence;
      if (code === "EACCES" || code === "EPERM") {
        return { unavailable: "Permission denied while resolving the evidence path." };
      }
      throw error;
    }
    return { path: current };
  }

  reference(value: unknown, field: string, base?: string): string | null {
    if (value == null) return null;
    if (typeof value !== "string" || !value.trim()) {
      throw new Error(`${field} must be a nonempty string.`);
    }
    this.location(value, base);
    return value;
  }

  index(): Buffer {
    try {
      const location = this.location("problem-run.json");
      if ("unavailable" in location) throw new Error(location.unavailable);
      if (!statSync(location.path).isFile()) throw new Error("The index must be a regular file.");
      return readFileSync(location.path);
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      const reason = code === "EACCES" || code === "EPERM"
        ? "Permission denied while reading the index."
        : error instanceof Error ? error.message : String(error);
      throw new Error(`Cannot open problem-run.json: ${reason}`);
    }
  }

  private readText(path: string): TextObservation {
    const location = this.location(path);
    if ("unavailable" in location) return location;
    try {
      if (!statSync(location.path).isFile()) return { unavailable: "Not a regular file." };
      return { source: readFileSync(location.path, "utf8") };
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      const unavailable = code === "EACCES" || code === "EPERM"
        ? "Permission denied while reading the evidence file."
        : missingEvidence.unavailable;
      return { unavailable };
    }
  }

  private observeJson(path: string): JsonObservation {
    const file = this.readText(path);
    if ("unavailable" in file) return { data: null, unavailable: file.unavailable };
    try {
      return { data: asObject(JSON.parse(file.source)) };
    } catch {
      return { data: null, unavailable: "File is not a JSON object." };
    }
  }

  json(path: string | null): LinkedObject | null {
    return path === null ? null : { path, ...this.observeJson(path) };
  }

  verdict(selection: VerdictSelection): VerdictObservation {
    if (selection.selected) {
      return { ...selection, ...this.observeJson(selection.path) };
    }
    this.reference(selection.path, "verdict");
    return selection;
  }

  inventory(verdict: VerdictObservation, target: { problem: string; checkpoint: string },
    run: ReturnType<typeof planReconstruction>["run"], pinned: boolean) {
    if (!verdict.selected || !verdict.data) return null;
    if (!pinned && !Object.hasOwn(verdict.data, "test_collection_hash")) {
      return { state: "not_checked", reason: "No native inventory declared for this verdict." } as const;
    }
    if (run.catalogRevision !== catalogRevision) {
      return { state: "unavailable", reason: "Cannot verify inventory for this catalog revision." } as const;
    }
    if (run.evaluatorRevision !== evaluatorRevision) {
      return { state: "unavailable", reason: "Cannot verify inventory for this evaluator revision." } as const;
    }
    const location = this.location(verdict.path);
    if ("unavailable" in location) return { state: "unavailable", reason: location.unavailable } as const;
    const path = relative(this.root, join(dirname(location.path), "report.json"));
    const report = this.observeJson(path);
    if (!report.data) return { state: "unavailable", path, reason: "Execution report: " + report.unavailable } as const;
    try {
      return { state: "reconciled", path, ...reconcileInventory(verdict.data, report.data, target) } as const;
    } catch (error) {
      const reason = error instanceof Error ? error.message : "Unrecognized test evidence.";
      return { state: "unavailable", path, reason } as const;
    }
  }

  private launcherResult(directory: string, id: string): { path: string } & LauncherResult {
    const path = childPath(directory, "result.json");
    let file: TextObservation;
    try {
      file = this.readText(path);
    } catch {
      return {
        path, state: "unavailable", outcome: null,
        reason: "Launcher result path could not be safely resolved within the retained run.",
      };
    }
    if ("unavailable" in file) {
      return { path, state: "unavailable", outcome: null, reason: file.unavailable };
    }
    const result = decodeLauncherResult(file.source, id);
    if (result.state === "reported") {
      try {
        this.reference(result.snapshot, "launcher snapshot", directory);
        this.reference(result.evidence, "launcher evidence", directory);
      } catch {
        return {
          path, state: "malformed", outcome: null,
          reason: "Launcher result links cannot be safely resolved within the retained run.",
        };
      }
    }
    return { path, ...result };
  }

  submission(submission: string | null, digest: string | null, selected: boolean) {
    const submissionCheck = selected || submission !== null || digest !== null
      ? checkSubmission(submission === null ? null : this.location(submission),
        digest === null ? null : this.location(digest))
      : null;
    return { submission, digest, submissionCheck };
  }

  attempt(id: string) {
    if (id === "." || id === ".." || id.includes("/") || id.includes("\0")) {
      throw new Error("Attempt IDs must be single path components.");
    }
    const directory = join("attempts", id);
    const record = this.json(childPath(directory, "attempt.json"));
    this.reference(record?.data?.startingFiles, "attempt startingFiles", directory);
    return { attemptId: id, record, launcherResult: this.launcherResult(directory, id) };
  }

  continuity(previous: PlannedCheckpoint | undefined, implementation: PlannedCheckpoint["implementation"],
    first: ReturnType<PackageReader["attempt"]> | undefined) {
    if (!previous || implementation === "supplied" || implementation === "not_started") return null;
    if (!first && implementation === null) return null;
    const link = { previousCheckpoint: previous.checkpoint, attemptId: first?.attemptId ?? null };
    const unavailable = (reason: string) => ({ ...link, state: "unavailable" as const, reason });
    if (!first) return unavailable("No first attempt indexed for this implementation.");
    if (!previous.verdictSelection.selected || !previous.gradedSource) {
      return unavailable("No preceding selected grade with an indexed source tree.");
    }
    const attempt = first.record?.data;
    if (attempt?.attemptId !== first.attemptId || typeof attempt.startingFiles !== "string") {
      return unavailable("No matching first attempt record with starting files.");
    }
    const graded = this.location(previous.gradedSource);
    const base = join("attempts", first.attemptId);
    const directory = this.location(base);
    const starting = this.location(attempt.startingFiles, base);
    if ("unavailable" in graded) return unavailable("Graded source: " + graded.unavailable);
    if ("unavailable" in directory || "unavailable" in starting) return unavailable("Starting files not accessible.");
    if (!isWithin(directory.path, starting.path) || overlap(graded.path, starting.path)) {
      return unavailable("Expected separate graded and attempt source directories.");
    }
    const inputs = attempt.inputs;
    if (inputs && typeof inputs === "object" && "assets" in inputs && typeof inputs.assets === "string") {
      const assets = this.location(inputs.assets, base);
      if ("path" in assets && (overlap(assets.path, starting.path) || overlap(assets.path, graded.path))) {
        return unavailable("Source evidence overlaps the supplied assets.");
      }
    }
    try {
      const gradedDigest = sourceDigest(graded.path);
      const startingDigest = sourceDigest(starting.path);
      const state = gradedDigest === startingDigest ? "matched" : "mismatch";
      return { ...link, state, gradedDigest, startingDigest } as const;
    } catch {
      return unavailable("Cannot verify both trees as readable, self-contained source directories.");
    }
  }

  measurements(evidence: string | null, checkpoint: string) {
    const measurement = this.json(evidence === null ? null : childPath(evidence, "measurement.json"));
    const value = measurement?.data?.quality;
    const metadata = value && typeof value === "object" && !Array.isArray(value) ? value as JsonObject : null;
    const qualityReport = this.json(this.reference(metadata?.report, "quality report"));
    const diagnostics = qualityReport?.data && qualityReport.path.endsWith("/quality.json")
      ? this.readText(qualityReport.path.slice(0, -"quality.json".length) + "quality.stderr.log")
      : null;
    const mismatch = measurementMismatch(measurement?.data, checkpoint);
    const quality = mismatch ? unavailableQuality(mismatch) : checkpointQuality(metadata, qualityReport?.data ?? null,
      diagnostics && "source" in diagnostics ? diagnostics.source : null);
    return { measurement, qualityReport, quality };
  }
}

export function readReport(root: string) {
  const reader = new PackageReader(root);
  const source = reader.index();
  const index = parseIndex(source.toString("utf8"));
  const plan = planReconstruction(index);
  const checkpoints = plan.checkpoints.map(({ checkpoint, attemptIds, verdictSelection, ...state }, position) => {
    const attempts = attemptIds.map((id) => reader.attempt(id));
    const gradedSource = reader.reference(state.gradedSource, "graded source");
    const evidence = reader.reference(state.evidence, "evidence");
    const verdict = reader.verdict(verdictSelection);
    const target = { problem: plan.run.problem, checkpoint, purpose: state.purpose };
    const inventory = reader.inventory(verdict, target, plan.run, index.evidenceKind === "pinned-offline");
    return {
      checkpoint,
      ...state,
      ...reader.submission(state.submission, state.digest, verdict.selected),
      verdict,
      inventory,
      correctness: inventory?.state === "unavailable"
        ? { kind: "unavailable" as const, reason: inventory.reason }
        : checkpointCorrectness(verdict, target),
      evidence,
      gradedSource,
      attempts,
      sourceContinuity: reader.continuity(plan.checkpoints[position - 1], state.implementation, attempts[0]),
      ...reader.measurements(evidence, checkpoint),
    };
  });
  return {
    run: {
      index: "problem-run.json",
      indexSha256: createHash("sha256").update(source).digest("hex"),
      ...plan.run,
    },
    unverifiedSubmissions: checkpoints
      .filter(row => row.submissionCheck && row.submissionCheck.state !== "matched")
      .map(row => row.checkpoint),
    correctness: summarizeCorrectness(checkpoints),
    quality: summarizeQuality(checkpoints),
    usage: summarizeUsage(checkpoints),
    checkpoints,
  };
}
