export type WorkCommand = "implement" | "evaluate" | "run";

declare const selectionBrand: unique symbol;
type Selection<T, Kind extends string> = T & { readonly [selectionBrand]: Kind };
export type ProblemId = Selection<string, "problem">;
export type CheckpointNumber = Selection<number, "checkpoint">;
export type AssemblyLineId = Selection<string, "assembly-line">;

export function parseCheckpointNumber(value: string): CheckpointNumber | null {
  const number = Number(value);
  return /^[1-9][0-9]*$/.test(value) && Number.isSafeInteger(number) ? number as CheckpointNumber : null;
}

type Target = { problem: ProblemId; output: string };
export type WorkRequest = Target & (
  | { command: "implement"; checkpoint: CheckpointNumber; source: string; line: AssemblyLineId }
  | { command: "evaluate"; checkpoint: CheckpointNumber; source: string }
  | { command: "run"; line: AssemblyLineId }
);

type ParseResult =
  | { ok: true; request: WorkRequest }
  | { ok: false; reason: string };

const flags = {
  implement: ["--problem", "--checkpoint", "--assembly-line", "--source", "--output"],
  evaluate: ["--problem", "--checkpoint", "--source", "--output"],
  run: ["--problem", "--assembly-line", "--output"],
} satisfies Record<WorkCommand, string[]>;

export function parseWorkRequest(command: WorkCommand, args: readonly string[]): ParseResult {
  const required = flags[command];
  const values = new Map<string, string>();
  for (let i = 0; i < args.length; i += 2) {
    const flag = args[i];
    if (!required.includes(flag)) {
      return { ok: false, reason: `Unexpected argument ${JSON.stringify(flag)}.` };
    }
    if (values.has(flag)) {
      return { ok: false, reason: `Supply ${flag} exactly once.` };
    }
    const value = args[i + 1];
    if (value === undefined || !value.trim() || value.startsWith("--")) {
      return { ok: false, reason: `${flag} requires a value.` };
    }
    values.set(flag, value);
  }

  for (const flag of required) {
    if (!values.has(flag)) return { ok: false, reason: `Missing required argument ${flag}.` };
  }

  const rawProblem = values.get("--problem")!;
  const output = values.get("--output")!;
  if (!/^[a-z0-9_]+$/.test(rawProblem)) {
    return { ok: false, reason: `Invalid --problem ${JSON.stringify(rawProblem)}; supply one problem ID.` };
  }
  const problem = rawProblem as ProblemId;

  let line: AssemblyLineId | undefined;
  if (command !== "evaluate") {
    const rawLine = values.get("--assembly-line")!;
    if (!/^[a-z0-9_][a-z0-9_-]*$/.test(rawLine)) {
      return { ok: false, reason: `Invalid --assembly-line ${JSON.stringify(rawLine)}; supply one line ID.` };
    }
    line = rawLine as AssemblyLineId;
    if (command === "run") return { ok: true, request: { command, problem, output, line } };
  }

  const number = values.get("--checkpoint")!;
  const checkpoint = parseCheckpointNumber(number);
  if (checkpoint === null) {
    return { ok: false, reason: `Invalid --checkpoint ${JSON.stringify(number)}; supply one positive integer.` };
  }

  const source = values.get("--source")!;
  const target = { problem, output, checkpoint, source };
  return {
    ok: true,
    request: line === undefined
      ? { command: "evaluate", ...target }
      : { command: "implement", ...target, line },
  };
}
