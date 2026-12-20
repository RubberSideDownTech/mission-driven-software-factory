import { mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { directoryLocation, InvalidDirectoryPath, isWithin } from "./paths";
import { readReport } from "./report";

type Reply = { code: 0 | 1 | 2; text: string };

function parseArgs(args: readonly string[]): { run: string; output: string } {
  const values = new Map<string, string>();
  for (let index = 0; index < args.length; index += 2) {
    const flag = args[index];
    if (flag !== "--run" && flag !== "--output") {
      throw new Error(`Unexpected argument: ${flag}.`);
    }
    if (values.has(flag)) throw new Error(`${flag} must be supplied only once.`);
    const value = args[index + 1];
    if (!value || value.startsWith("--")) throw new Error(`${flag} requires a directory.`);
    values.set(flag, value);
  }
  const run = values.get("--run");
  const output = values.get("--output");
  if (run === undefined) throw new Error("--run is required.");
  if (output === undefined) throw new Error("--output is required.");
  return { run, output };
}

class InvalidOutput extends Error {}

function emptyOutput(path: string, run: string): string {
  try {
    const output = directoryLocation(path, { allowMissing: true });
    if (isWithin(run, output)) throw new InvalidOutput("--output must be outside the retained run.");
    try {
      if (readdirSync(output).length !== 0) throw new InvalidOutput("--output must be empty.");
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
    return output;
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (error instanceof InvalidDirectoryPath) throw new InvalidOutput(error.message);
    if (code === "ENOTDIR" || code === "ENOENT" || code === "ELOOP") {
      throw new InvalidOutput("--output must resolve to a new or empty directory.");
    }
    throw error;
  }
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function analyze(args: readonly string[]): Reply {
  let inputs: ReturnType<typeof parseArgs>;
  try {
    inputs = parseArgs(args);
  } catch (error) {
    return { code: 2, text: `${message(error)} See scb analyze --help.` };
  }

  let run: string;
  try {
    run = directoryLocation(inputs.run);
  } catch (error) {
    return { code: 1, text: `Cannot open --run: ${message(error)}` };
  }

  let output: string;
  try {
    output = emptyOutput(inputs.output, run);
  } catch (error) {
    return error instanceof InvalidOutput
      ? { code: 2, text: `Invalid --output: ${message(error)}` }
      : { code: 1, text: `Cannot inspect --output: ${message(error)}` };
  }

  try {
    const report = readReport(run);
    const contents = `${JSON.stringify(report, null, 2)}\n`;
    mkdirSync(output, { recursive: true });
    const path = join(output, "report.json");
    writeFileSync(path, contents, { flag: "wx" });
    return { code: 0, text: `Analysis report: ${path}` };
  } catch (error) {
    return { code: 1, text: `Analysis could not complete: ${message(error)}` };
  }
}
