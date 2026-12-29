import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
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

const Evaluator = Context.Service<Evaluate>("scb/Evaluator");

function assessment(failure: string | null, grader: string): Effect.Effect<Grade, Unavailable, Evaluate> {
  const purpose = purposeFor(failure);
  return Effect.gen(function* () {
    const evaluate = yield* Evaluator;
    yield* Effect.try({
      try: () => evaluate(purpose.kind),
      catch: (error): Unavailable => ({ kind: "unavailable", error }),
    });
    return retained(purpose, grader);
  });
}

export function assess(failure: string | null, grader: string, evaluate: Evaluate): Grade | Unavailable {
  const handled: Effect.Effect<Grade | Unavailable> = assessment(failure, grader).pipe(
    Effect.provideService(Evaluator, evaluate),
    Effect.match({ onFailure: unavailable => unavailable, onSuccess: grade => grade }),
  );
  return Effect.runSync(handled);
}
