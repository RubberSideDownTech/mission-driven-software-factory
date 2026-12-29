import { join } from "node:path";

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
type Evaluate = (purpose: Purpose["kind"]) => undefined;

function purposeFor(failure: string | null): Purpose {
  return failure === null ? { kind: "normal" } : { kind: "diagnostic", reason: failure };
}

function retained(purpose: Purpose, grader: string): Grade {
  if (purpose.kind === "diagnostic") return purpose;
  return { kind: "normal", source: new NormalSource(grader) };
}

export function assess(failure: string | null, grader: string, evaluate: Evaluate): Grade | Unavailable {
  const purpose = purposeFor(failure);
  try {
    evaluate(purpose.kind);
  } catch (error) {
    return { kind: "unavailable", error };
  }
  return retained(purpose, grader);
}
