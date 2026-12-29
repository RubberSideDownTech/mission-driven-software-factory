import { join } from "node:path";
import type { IsolatedReceipt } from "./isolated-grade.ts";
import type { RunMode } from "./launcher-limits.ts";

class NormalSource {
  readonly #path: string;

  constructor(grader: string) {
    this.#path = join(grader, "source");
  }

  get path() {
    return this.#path;
  }
}

export type GradedSource = NormalSource;
type Diagnostic = { kind: "diagnostic"; reason: string };
type Purpose = { kind: "normal" } | Diagnostic;
type Grade = { kind: "normal"; source: GradedSource } | Diagnostic;

type Unavailable = { kind: "unavailable"; error: unknown };
type Receipt = IsolatedReceipt | { kind: "fixture" | "pinned"; directory: string };
type Evaluate = (purpose: Purpose["kind"]) => Receipt;

function purposeFor(failure: string | null): Purpose {
  return failure === null ? { kind: "normal" } : { kind: "diagnostic", reason: failure };
}

function retained(purpose: Purpose, grader: string): Grade {
  if (purpose.kind === "diagnostic") return purpose;
  return { kind: "normal", source: new NormalSource(grader) };
}

export function assess(failure: string | null, mode: RunMode, grader: string, evaluate: Evaluate): Grade | Unavailable {
  const purpose = purposeFor(failure);
  try {
    const receipt = evaluate(purpose.kind);
    if (receipt.kind !== mode || receipt.directory !== grader) {
      throw new Error("Grade does not belong to this handoff.");
    }
    return retained(purpose, receipt.directory);
  } catch (error) {
    return { kind: "unavailable", error };
  }
}
