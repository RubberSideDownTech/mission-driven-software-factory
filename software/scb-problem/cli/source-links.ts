import { lstatSync, readlinkSync } from "node:fs";
import { isAbsolute, join, relative } from "node:path";

type ResolvedEntry = {
  parts: readonly string[];
  kind: "directory" | "file";
};

export function resolveSourceLink(root: string, link: string, retainedRoot?: string): string {
  const path = relative(root, link);
  if (!path || isAbsolute(path) || path === ".." || path.startsWith("../")) {
    throw new Error("Source link is outside its tree.");
  }

  const activeLinks = new Set<string>();
  function resolvePath(base: readonly string[], target: string): ResolvedEntry {
    let current: ResolvedEntry = { parts: base, kind: "directory" };
    for (const name of target.split("/")) {
      if (current.kind !== "directory") throw new Error("Source link traverses a regular file.");
      if (name === "" || name === ".") continue;
      if (name === "..") {
        if (current.parts.length === 0) throw new Error("Source link escapes its tree.");
        current = { parts: current.parts.slice(0, -1), kind: "directory" };
        continue;
      }

      const parts = [...current.parts, name];
      const entry = join(root, ...parts);
      const stat = lstatSync(entry);
      if (stat.isSymbolicLink()) {
        if (activeLinks.has(entry)) throw new Error("Cyclic source link.");
        const next = readlinkSync(entry);
        if (isAbsolute(next)) throw new Error("Absolute source link.");
        activeLinks.add(entry);
        current = resolvePath(current.parts, next);
        activeLinks.delete(entry);
        continue;
      }

      const kind = stat.isDirectory() ? "directory" : stat.isFile() ? "file" : null;
      if (kind === null) throw new Error("Source link does not resolve to a regular file or directory.");
      if (retainedRoot !== undefined) {
        const retained = lstatSync(join(retainedRoot, ...parts), { throwIfNoEntry: false });
        if (!(kind === "directory" ? retained?.isDirectory() : retained?.isFile())) {
          throw new Error("A source link target or path component could not be retained.");
        }
      }
      current = { parts, kind };
    }
    return current;
  }

  return join(root, ...resolvePath([], path).parts);
}
