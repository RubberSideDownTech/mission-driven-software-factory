import { spawnSync } from "node:child_process";
import { realpathSync } from "node:fs";
import { posix } from "node:path";
import { parse } from "yaml";
import { allowedMs } from "./experiment-time.ts";
import type { CheckpointNumber, ProblemId } from "./request.ts";
import { catalogRevision } from "../../scb-analysis/pins.ts";

export { catalogRevision };

type Problem = { id: string; checkpointCount: number };
type ConfigObservation =
  | { id: string; status: "unavailable" }
  | { id: string; status: "available"; yaml: string };
type Listing = { problems: Problem[]; unavailable: number };

export function problemDirectoryIds(entries: readonly string[]): string[] {
  return entries.filter((id) => /^[a-z0-9_]+$/.test(id));
}

function gitBytes(repo: string, args: string[], input?: string, deadline = Infinity): Buffer {
  const result = spawnSync("git", [
    "-C", repo, "-c", `safe.directory=${repo}`, "-c", "core.fsmonitor=false", ...args,
  ], {
    input,
    ...(Number.isFinite(deadline) ? { timeout: allowedMs(deadline, 2_000_000_000), killSignal: "SIGKILL" as const } : {}),
    maxBuffer: 64 * 1024 * 1024,
    env: {
      PATH: process.env.PATH ?? "/usr/bin:/bin",
      GIT_CONFIG_NOSYSTEM: "1",
      GIT_CONFIG_GLOBAL: "/dev/null",
      GIT_NO_REPLACE_OBJECTS: "1",
      GIT_NO_LAZY_FETCH: "1",
      GIT_ALLOW_PROTOCOL: "",
    },
  });
  if ((result.error as NodeJS.ErrnoException | undefined)?.code === "ETIMEDOUT") {
    throw new Error("Run hard limit reached while reading the catalog");
  }
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(`Git ${args[0]} failed for the local catalog at ${catalogRevision}: ${
      result.stderr.toString("utf8").trim() || result.signal || `exit ${result.status}`}`);
  }
  return result.stdout;
}

function git(repo: string, args: string[], input?: string, deadline = Infinity): string {
  return gitBytes(repo, args, input, deadline).toString("utf8");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function parseProblemConfig(id: string, yaml: string) {
  const config: unknown = parse(yaml);
  if (!isRecord(config) || config.name !== id || !isRecord(config.checkpoints)) {
    throw new Error(`Invalid catalog config for ${id}`);
  }
  const checkpoints = Object.keys(config.checkpoints);
  if (checkpoints.length === 0 || checkpoints.some((key) => !/^checkpoint_[1-9]\d*$/.test(key))) {
    throw new Error(`Invalid checkpoint declarations for ${id}`);
  }
  return { config, declarations: config.checkpoints, checkpoints };
}

export function summarizeCatalog(observations: readonly ConfigObservation[]): Listing {
  if (observations.length === 0) {
    throw new Error("No problem directories found in the pinned catalog tree.");
  }
  let unavailable = 0;
  const problems: Problem[] = [];
  for (const observation of observations) {
    if (observation.status === "unavailable") {
      unavailable++;
      continue;
    }
    const { id, yaml } = observation;
    problems.push({ id, checkpointCount: parseProblemConfig(id, yaml).checkpoints.length });
  }
  if (problems.length === 0) throw new Error("No problem configs are available in the local catalog.");
  problems.sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  return { problems, unavailable };
}

function readCatalogConfigs(repo: string): ConfigObservation[] {
  const root = git(repo, ["ls-tree", "-d", "--name-only", "-z", "--full-tree", catalogRevision]);
  const configs = problemDirectoryIds(root.split("\0"))
    .map((id) => ({ id, path: `${catalogRevision}:${id}/config.yaml` }));
  if (configs.length === 0) return [];

  const objects = git(repo, ["cat-file", "--batch-check=%(objectname) %(objecttype)"],
    configs.map(({ path }) => path).join("\n") + "\n").trimEnd().split("\n");
  return configs.map(({ id, path }, i): ConfigObservation => {
    const object = objects[i];
    if (object === `${path} missing`) return { id, status: "unavailable" };
    const missingOid = /^([a-f0-9]{40}) missing$/.exec(object ?? "");
    if (missingOid) {
      const entry = git(repo, ["ls-tree", "-z", "--full-tree", `${catalogRevision}:${id}`, "--", "config.yaml"]);
      const configBlob = /^100(?:644|755) blob ([a-f0-9]{40})\tconfig\.yaml\0$/.exec(entry);
      if (configBlob?.[1] === missingOid[1]) return { id, status: "unavailable" };
    }
    const blob = /^([a-f0-9]{40}) blob$/.exec(object ?? "");
    if (!blob) throw new Error(`Cannot inspect the pinned config for ${id}.`);
    return { id, status: "available", yaml: git(repo, ["cat-file", "blob", blob[1]]) };
  });
}

function localCatalogPath(catalogPath: string | undefined): string {
  if (!catalogPath) {
    throw new Error("Set SCBENCH_PROBLEMS_PATH to a local Git repository containing the pinned SCB catalog.");
  }
  return realpathSync(catalogPath);
}

export function listProblems(catalogPath: string | undefined): Listing {
  return summarizeCatalog(readCatalogConfigs(localCatalogPath(catalogPath)));
}

function readTargetConfig(catalogPath: string | undefined, problem: ProblemId, deadline = Infinity) {
  const repo = localCatalogPath(catalogPath);
  const rootEntry = git(repo, ["ls-tree", "-d", "--name-only", "-z", "--full-tree", catalogRevision, "--", problem], undefined, deadline);
  const unsupported = `Unsupported --problem ${JSON.stringify(problem)} in the pinned SCB catalog. See scb problems.`;
  if (rootEntry !== `${problem}\0`) return { ok: false, reason: unsupported } as const;

  const entry = git(repo, ["ls-tree", "-z", "--full-tree", `${catalogRevision}:${problem}`, "--", "config.yaml"], undefined, deadline);
  if (!entry) return { ok: false, reason: unsupported } as const;
  const blob = /^100(?:644|755) blob ([a-f0-9]{40})\tconfig\.yaml\0$/.exec(entry);
  if (!blob) throw new Error(`Invalid config entry for ${problem} in the pinned SCB catalog.`);
  const parsed = parseProblemConfig(problem, git(repo, ["cat-file", "blob", blob[1]], undefined, deadline));
  return { ok: true, repo, ...parsed } as const;
}

export function checkCatalogTarget(
  catalogPath: string | undefined, problem: ProblemId, checkpoint: CheckpointNumber | null,
): string | null {
  const selected = readTargetConfig(catalogPath, problem);
  if (!selected.ok) return selected.reason;
  const { checkpoints } = selected;
  if (checkpoint !== null && !checkpoints.includes(`checkpoint_${checkpoint}`)) {
    return `Unsupported --checkpoint ${checkpoint} for --problem ${problem}. Available checkpoints: ${
      checkpoints.map((id) => id.slice("checkpoint_".length)).join(", ")}.`;
  }
  return null;
}

type Asset = { path: string; bytes: Buffer; executable: boolean };

function assetPath(value: unknown): value is string {
  return typeof value === "string" &&
    value.split("/").every((part) => part !== "." && part !== ".." && /^[\w.-]+$/.test(part));
}

export function readImplementationTask(
  catalogPath: string | undefined, problem: ProblemId, checkpoint: CheckpointNumber,
): { statement: string; assets: Asset[] } {
  const repo = localCatalogPath(catalogPath);
  const read = (path: string) => git(repo, ["cat-file", "blob", `${catalogRevision}:${problem}/${path}`]);
  const config: unknown = parse(read("config.yaml"));
  if (!isRecord(config) || config.name !== problem || typeof config.entry_file !== "string" ||
      !/^[a-zA-Z_][a-zA-Z_0-9]*$/.test(config.entry_file)) {
    throw new Error(`Cannot resolve the Python entry file for ${problem}.`);
  }
  const file = `${config.entry_file}.py`;
  const statement = read(`checkpoint_${checkpoint}.md`)
    .replaceAll("%%%ENTRYPOINT:entry_file%%%", file)
    .replaceAll("%%%ENTRYPOINT:entry_command%%%", `uv run ${file}`);

  const declarations = config.static_assets ?? {};
  if (!isRecord(declarations)) throw new Error(`Invalid static assets for ${problem}.`);
  const assets = new Map<string, Asset>();
  for (const declaration of Object.values(declarations)) {
    if (!isRecord(declaration) || !assetPath(declaration.path)) {
      throw new Error(`Invalid static asset path for ${problem}.`);
    }
    const target = `${problem}/${declaration.path}`;
    const entries = git(repo, ["--literal-pathspecs", "ls-tree", "--full-tree", "-rz", catalogRevision, "--", target])
      .split("\0").filter(Boolean);
    if (entries.length === 0) throw new Error(`Missing pinned asset ${target}.`);
    for (const entry of entries) {
      const match = /^100(644|755) blob ([a-f0-9]{40})\t(.+)$/.exec(entry);
      if (!match || (match[3] !== target && !match[3].startsWith(`${target}/`))) {
        throw new Error(`Unsupported pinned asset entry under ${target}.`);
      }
      const path = posix.relative(problem, match[3]);
      if (!assetPath(path)) throw new Error(`Unsafe pinned asset path under ${target}.`);
      if (!assets.has(path)) {
        assets.set(path, {
          path, executable: match[1] === "755", bytes: gitBytes(repo, ["cat-file", "blob", match[2]]),
        });
      }
    }
  }
  return { statement, assets: [...assets.values()] };
}

function assetPaths(assets: unknown): string[] {
  if (assets == null) return [];
  if (!isRecord(assets)) throw new Error("Invalid static_assets declaration.");
  return Object.values(assets).map((asset) => {
    if (!isRecord(asset) || typeof asset.path !== "string") {
      throw new Error("A declared asset needs a relative path.");
    }
    const path = asset.path.replace(/\/+$/, "");
    if (path.split("/").some((part) => !part || part === "." || part === "..") ||
        /[\0\r\n\t]/.test(path)) {
      throw new Error(`Invalid declared asset path: ${JSON.stringify(asset.path)}.`);
    }
    return path;
  });
}

function checkpointOrder(declarations: Record<string, unknown>, checkpoints: readonly string[]): string[] {
  const orders = new Set<number>();
  return checkpoints.map((id) => {
    const declaration = declarations[id];
    const order = isRecord(declaration) ? declaration.order : undefined;
    if (typeof order !== "number" || !Number.isSafeInteger(order) || orders.has(order)) {
      throw new Error(`Invalid or ambiguous checkpoint order: ${id}.`);
    }
    orders.add(order);
    return { id, order };
  }).sort((a, b) => a.order - b.order).map(({ id }) => id);
}

function readAssets(repo: string, tree: string, paths: readonly string[], deadline: number) {
  const files = new Map<string, { oid: string; mode: number }>();
  for (const path of paths) {
    const entries = git(repo, ["--literal-pathspecs", "ls-tree", "-r", "-z", "--full-tree", tree, "--", path], undefined, deadline);
    if (!entries) throw new Error(`Declared asset is unavailable: ${path}.`);
    for (const line of entries.slice(0, -1).split("\0")) {
      const entry = /^100(644|755) blob ([a-f0-9]{40})\t(.+)$/.exec(line);
      if (!entry || (entry[3] !== path && !entry[3].startsWith(`${path}/`)) ||
          posix.normalize(entry[3]) !== entry[3] || /[\r\n\t]/.test(entry[3])) {
        throw new Error(`Unsupported file in declared asset: ${path}.`);
      }
      files.set(entry[3], { oid: entry[2], mode: Number.parseInt(entry[1], 8) });
    }
  }
  return Array.from(files, ([path, { oid, mode }]) => ({
    path, mode, bytes: gitBytes(repo, ["cat-file", "blob", oid], undefined, deadline),
  }));
}

export function readRunPlan(catalogPath: string | undefined, problem: ProblemId, deadline = Infinity) {
  const selected = readTargetConfig(catalogPath, problem, deadline);
  if (!selected.ok) return selected;
  const { repo, config, declarations, checkpoints } = selected;
  const tree = `${catalogRevision}:${problem}`;
  const entry = config.entry_file;
  if (typeof entry !== "string" || !/^[a-z][a-z0-9_]*$/.test(entry)) {
    throw new Error(`Unsupported entry_file for ${problem}.`);
  }
  const entryFile = `${entry}.py`;
  return {
    ok: true,
    repo,
    checkpoints: checkpointOrder(declarations, checkpoints),
    assets: readAssets(repo, tree, assetPaths(config.static_assets), deadline),
    statement(checkpoint: string) {
      const path = `${checkpoint}.md`;
      const entry = git(repo, ["ls-tree", "-z", "--full-tree", tree, "--", path], undefined, deadline);
      const blob = /^100(?:644|755) blob ([a-f0-9]{40})\t[^\0]+\0$/.exec(entry);
      if (!blob) throw new Error(`Missing or invalid pinned statement: ${path}.`);
      const original = gitBytes(repo, ["cat-file", "blob", blob[1]], undefined, deadline);
      const resolved = original.toString("utf8").replace(/%%%ENTRYPOINT:([^%]+)%%%/g, (_, name: string) => {
        if (name === "entry_file") return entryFile;
        if (name === "entry_command") return `uv run ${entryFile}`;
        throw new Error(`Unknown entrypoint placeholder: ${name}.`);
      });
      return { original, resolved };
    },
  } as const;
}
