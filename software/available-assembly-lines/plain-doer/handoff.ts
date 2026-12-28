import {
  lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync,
} from "node:fs";
import { join } from "node:path";
import {
  attemptIdentity, failureEvidence, failureResult, launchDirectory, parseRequest, RequestError,
} from "./request";
import { sourceArtifactLimitBytes, sourceArtifactLimitMiB } from "./snapshot";

const seedMarker = "__PLAIN_DOER_SEED__";
const maxEncodedSeed = 64 * 1024;

const commonExit = "Exit: 0 = requested offline action completed; 1 = action failed; 2 = invalid command line.";
const help = {
  root: `Plain-doer offline handoff helper (Bun required).
Prepare or record a file handoff in a private attempt directory. Does not launch Fabro or a worker.
To run a task without these diagnostics, use ./launch --help from this component directory.

Usage: bun handoff.ts <prepare|record-failure> [arguments]
Use --help on either command for required inputs and outputs.
Example: bun handoff.ts prepare --attempt-dir ./attempt
${commonExit}`,
  prepare: `Prepare a small plain-doer v1 handoff for offline inspection. Does not run Fabro.
Usage: bun handoff.ts prepare --attempt-dir <dir>
Required: --attempt-dir is a fresh private directory holding request.json and the task inputs.
The v1 request names requirements, assets and startingFiles relative to the directory; startingFiles may be null.
Writes .plain-doer-launch/task.fabro and workflow.toml in the attempt directory.
This diagnostic is limited to a 64 KiB encoded seed; ./launch uses a separate chunked upload.
Preparation is not implementation success and writes no success result. A matched preparation failure writes result.json.
Example: bun handoff.ts prepare --attempt-dir ./attempt
${commonExit}`,
  "record-failure": `Record an already reported failure; does not run Fabro or inspect a worker.
Usage: bun handoff.ts record-failure --attempt-dir <dir> --reason <text>
Required: --attempt-dir holds request.json; --reason is a nonblank, operator-screened failure description (no secrets).
Writes matching result.json and creates plain-doer-failure/ in the attempt directory; never replaces a result.
Example: bun handoff.ts record-failure --attempt-dir ./attempt --reason "Worker launch refused"
${commonExit}`,
} as const;

type Command =
  | { kind: "help"; topic: keyof typeof help }
  | { kind: "prepare"; dir: string }
  | { kind: "record-failure"; dir: string; reason: string };

function command(args: string[]): Command {
  const [name, ...rest] = args;
  if (args.includes("--help")) {
    return { kind: "help", topic: name === "prepare" || name === "record-failure" ? name : "root" };
  }
  if (name !== "prepare" && name !== "record-failure") throw new Error("Expected prepare or record-failure");

  const required = name === "prepare" ? ["--attempt-dir"] : ["--attempt-dir", "--reason"];
  const values = new Map<string, string>();
  for (let i = 0; i < rest.length; i += 2) {
    const flag = rest[i]!;
    const value = rest[i + 1];
    if (!required.includes(flag) || values.has(flag) || !value?.trim() || value.startsWith("--")) {
      throw new Error(`Invalid argument for ${name}: ${flag}`);
    }
    values.set(flag, value);
  }
  for (const flag of required) if (!values.has(flag)) throw new Error(`Missing required ${flag}`);
  const dir = values.get("--attempt-dir")!;
  return name === "prepare" ? { kind: name, dir } : { kind: name, dir, reason: values.get("--reason")! };
}

export function regularFile(path: string) {
  const stat = lstatSync(path);
  if (!stat.isFile() || stat.nlink !== 1) throw new RequestError("Expected a regular, unlinked input file");
  return stat;
}

export function requireDirectory(path: string): void {
  if (!lstatSync(path).isDirectory()) throw new RequestError("Expected a real input directory");
}

export function beneath(root: string, relative: string): string {
  const parts = relative.split("/");
  for (const part of parts.slice(0, -1)) {
    root = join(root, part);
    requireDirectory(root);
  }
  return join(root, parts.at(-1)!);
}

function readRequest(root: string, maxBytes?: number): unknown {
  const path = join(root, "request.json");
  const { size } = regularFile(path);
  if (maxBytes !== undefined && size > maxBytes) throw new RequestError("request.json is too large");
  try {
    return JSON.parse(readFileSync(path, "utf8")) as unknown;
  } catch {
    throw new RequestError("Cannot read request.json as JSON");
  }
}

export function readAttempt(dir: string, maxRequestBytes?: number): { root: string; value: unknown } {
  requireDirectory(dir);
  const root = realpathSync(dir);
  return { root, value: readRequest(root, maxRequestBytes) };
}

function quote(text: string): string {
  return "'" + text.replaceAll("'", "'\\''") + "'";
}

function seedFor(root: string, request: ReturnType<typeof parseRequest>): string {
  const lines: string[] = [];
  let bytes = 0;
  function add(line: string): void {
    bytes += Buffer.byteLength(line) + 1;
    if (4 * Math.ceil(bytes / 3) > maxEncodedSeed) {
      throw new RequestError("Task exceeds the bounded offline seed transport");
    }
    lines.push(line);
  }
  function file(from: string, to: string): void {
    const stat = regularFile(from);
    if (stat.size > maxEncodedSeed) throw new RequestError("Task exceeds the bounded offline seed transport");
    const data = readFileSync(from).toString("base64");
    add(`printf '%s' '${data}' | base64 -d > ${quote(to)}`);
    add(`chmod ${(stat.mode & 0o777).toString(8)} ${quote(to)}`);
  }
  function tree(from: string, to: string): void {
    requireDirectory(from);
    for (const name of readdirSync(from).sort()) {
      const source = join(from, name);
      const destination = `${to}/${name}`;
      if (lstatSync(source).isDirectory()) {
        add(`mkdir ${quote(destination)}`);
        tree(source, destination);
      } else {
        file(source, destination);
      }
    }
  }
  add("set -eu");
  add("umask 077");
  add("mkdir .plain-doer assets source");
  file(beneath(root, request.requirements), ".plain-doer/task.md");
  tree(beneath(root, request.assets), "assets");
  if (request.startingFiles !== null) tree(beneath(root, request.startingFiles), "source");
  return lines.join("\n") + "\n";
}

export function writeWorkflow(destination: string, seed: string, executionSeconds = 300) {
  const template = readFileSync(join(import.meta.dir, "task.fabro"), "utf8");
  const doer = 'doer [shape=box, timeout="5m"';
  if (!Number.isSafeInteger(executionSeconds) || executionSeconds < 1 || template.split(doer).length !== 2) {
    throw new Error("Invalid doer timeout or graph template");
  }
  const timed = executionSeconds === 300 ? template : template.replace(doer,
    `doer [shape=box, timeout="${executionSeconds}s"`);
  const limits = [
    ["__PLAIN_DOER_SOURCE_LIMIT_BYTES__", sourceArtifactLimitBytes],
    ["__PLAIN_DOER_SOURCE_LIMIT_MIB__", sourceArtifactLimitMiB],
  ] as const;
  if (template.split(seedMarker).length !== 2
      || limits.some(([marker]) => template.split(marker).length !== 2)) {
    throw new Error("Invalid local graph template");
  }
  const graph = limits.reduce((text, [marker, limit]) => text.replace(marker, String(limit)),
    timed.replace(seedMarker, Buffer.from(seed).toString("base64")));
  writeFileSync(join(destination, "task.fabro"), graph, { mode: 0o600, flag: "wx" });
  writeFileSync(join(destination, "workflow.toml"), readFileSync(join(import.meta.dir, "workflow.toml")), {
    mode: 0o600, flag: "wx",
  });
  return graph;
}

function publishFailure(root: string, attemptId: string, reason: string): void {
  const evidence = join(root, failureEvidence);
  mkdirSync(evidence, { mode: 0o700 });
  writeFileSync(join(root, "result.json"), JSON.stringify(failureResult(attemptId, reason), null, 2) + "\n", {
    flag: "wx",
    mode: 0o600,
  });
}

function prepare(root: string, value: unknown): void {
  const launch = join(root, launchDirectory);
  const result = join(root, "result.json");
  try {
    lstatSync(result);
    throw new RequestError("Attempt already has a result");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
  mkdirSync(launch, { mode: 0o700 });
  try {
    writeWorkflow(launch, seedFor(root, parseRequest(value)));
  } catch (error) {
    rmSync(launch, { recursive: true });
    publishFailure(root, attemptIdentity(value), reasonFor(error));
    throw error;
  }
}

export function reasonFor(error: unknown): string {
  return error instanceof RequestError ? error.message : "Cannot prepare or write the private handoff";
}

function main(args: string[]): number {
  let action: Command;
  try {
    action = command(args);
  } catch (error) {
    console.error((error as Error).message);
    console.error("Use bun handoff.ts --help for usage.");
    return 2;
  }
  if (action.kind === "help") {
    console.log(help[action.topic]);
    return 0;
  }
  try {
    const { root, value } = readAttempt(action.dir, maxEncodedSeed);
    const id = attemptIdentity(value);
    if (action.kind === "prepare") {
      prepare(root, value);
      console.log(`Prepared ${join(root, launchDirectory, "workflow.toml")} (not run)`);
    } else {
      publishFailure(root, id, action.reason);
      console.log(`Recorded failure in ${join(root, "result.json")}`);
    }
    return 0;
  } catch (error) {
    console.error(reasonFor(error));
    return 1;
  }
}

if (import.meta.main) process.exitCode = main(process.argv.slice(2));
