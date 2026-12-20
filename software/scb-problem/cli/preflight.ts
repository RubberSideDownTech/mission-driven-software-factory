import { accessSync, constants, readFileSync, realpathSync, statSync } from "node:fs";
import { dirname, isAbsolute, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { checkCatalogTarget } from "./problems.ts";
import type { AssemblyLineId, WorkRequest } from "./request.ts";

export const assemblyLineCatalog = "software/available-assembly-lines/catalog.json";
const catalogFile = new URL("../../available-assembly-lines/catalog.json", import.meta.url);

export const assemblyLineDirectory = dirname(fileURLToPath(catalogFile));

type LineCheck =
  | { status: "compatible"; launcher: string }
  | { status: "invalid-input"; reason: string }
  | { status: "invalid-catalog"; reason: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function checkAssemblyLine(catalog: unknown, id: AssemblyLineId): LineCheck {
  if (!isRecord(catalog)) return { status: "invalid-catalog", reason: "Expected an object of line entries." };
  if (!Object.hasOwn(catalog, id)) {
    return { status: "invalid-input", reason: `Unsupported --assembly-line ${JSON.stringify(id)}: not listed in the catalog.` };
  }
  const entry = catalog[id];
  if (!isRecord(entry) || typeof entry.input !== "string" || !entry.input.trim()) {
    return { status: "invalid-catalog", reason: `Entry ${JSON.stringify(id)} has no valid input type.` };
  }
  if (entry.input !== "task-request-v1" && entry.input !== "task-v1") {
    return { status: "invalid-input", reason: `Incompatible --assembly-line ${JSON.stringify(id)}: it does not accept v1 task requests.` };
  }
  const launcher = entry.launcher;
  if (typeof launcher !== "string" || !launcher.trim() || isAbsolute(launcher) ||
      launcher.includes("\0") || !launcher.split("/").some((part) => part && part !== ".") ||
      launcher.split("/").includes("..")) {
    return { status: "invalid-catalog", reason: `Entry ${JSON.stringify(id)} needs a launcher path within the catalog directory.` };
  }
  return { status: "compatible", launcher };
}

export function readAssemblyLine(id: AssemblyLineId) {
  let catalog: unknown;
  try {
    catalog = JSON.parse(readFileSync(catalogFile, "utf8"));
  } catch (error) {
    throw new Error(`Cannot read assembly-line catalog ${assemblyLineCatalog}: ${
      error instanceof Error ? error.message : String(error)}`);
  }
  const line = checkAssemblyLine(catalog, id);
  if (line.status === "invalid-catalog") {
    throw new Error(`Invalid assembly-line catalog ${assemblyLineCatalog}: ${line.reason}`);
  }
  return line;
}

type Validation =
  | { status: "invalid"; reason: string }
  | { status: "valid" }
  | { status: "implement"; request: Extract<WorkRequest, { command: "implement" }>; launcher: string };

const invalid = (reason: string): Validation => ({ status: "invalid", reason });

export function validateRequest(request: WorkRequest): Validation {
  let launcher: string | undefined;
  if (request.command !== "run") {
    try {
      if (!statSync(request.source).isDirectory()) throw new Error("Not a directory.");
      accessSync(request.source, constants.R_OK | constants.X_OK);
    } catch {
      return invalid(`Invalid --source ${JSON.stringify(request.source)}: supply a readable, searchable directory. An empty directory is allowed.`);
    }
  }
  if (request.command !== "evaluate") {
    const line = readAssemblyLine(request.line);
    if (line.status === "invalid-input") return invalid(line.reason);
    launcher = line.launcher;
  }
  const reason = checkCatalogTarget(process.env.SCBENCH_PROBLEMS_PATH, request.problem,
    request.command === "run" ? null : request.checkpoint);
  if (reason !== null) return invalid(reason);
  return request.command === "implement" && launcher !== undefined
    ? { status: "implement", request, launcher } : { status: "valid" };
}

export function executableLauncher(launcher: string): string {
  try {
    const root = realpathSync(dirname(fileURLToPath(catalogFile)));
    const executable = realpathSync(resolve(root, launcher));
    const rel = relative(root, executable);
    if (!rel || rel === ".." || rel.startsWith(`..${sep}`) || isAbsolute(rel) ||
        !statSync(executable).isFile()) {
      throw new Error("Expected a file within the assembly-line catalog directory.");
    }
    accessSync(executable, constants.X_OK);
    return executable;
  } catch (error) {
    throw new Error(`Catalog launcher ${JSON.stringify(launcher)} is unavailable: ${String(error)}`);
  }
}
