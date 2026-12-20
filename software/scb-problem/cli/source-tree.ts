import { createHash } from "node:crypto";
import {
  chmodSync, constants, copyFileSync, linkSync, lstatSync, mkdirSync, readFileSync,
  readdirSync, readlinkSync, symlinkSync,
} from "node:fs";
import { isAbsolute, join } from "node:path";

type Directory = { kind: "directory"; path: string; mode: number };
type RegularFile = { kind: "file"; path: string; mode: number; inode: string; linkCount: bigint };
type SymbolicLink = { kind: "symlink"; path: string; target: string };
type Entry = Directory | RegularFile | SymbolicLink;

function parentPath(path: string): string {
  return path.slice(0, Math.max(0, path.lastIndexOf("/")));
}

function validateSymbolicLinks(entries: ReadonlyMap<string, Entry>, root: Directory): void {
  const resolved = new Map<string, Directory | RegularFile>();
  const resolving = new Set<string>();
  const directoryEdges = new Map<string, string[]>();

  function follow(link: SymbolicLink): Directory | RegularFile {
    const cached = resolved.get(link.path);
    if (cached) return cached;
    if (resolving.has(link.path)) throw new Error(`Cyclic source link: ${link.path}.`);
    if (isAbsolute(link.target)) throw new Error(`Absolute source link: ${link.path}.`);

    resolving.add(link.path);
    let current = entries.get(parentPath(link.path)) ?? root;
    for (const component of link.target.split("/")) {
      if (current.kind !== "directory") {
        throw new Error(`Source link traverses a non-directory: ${link.path}.`);
      }
      if (component === "" || component === ".") continue;
      if (component === ".." && current.path === "") {
        throw new Error(`Source link escapes the snapshot: ${link.path}.`);
      }
      const path = component === ".." ? parentPath(current.path)
        : current.path ? `${current.path}/${component}` : component;
      const next = entries.get(path);
      if (!next) throw new Error(`Dangling source link: ${link.path}.`);
      current = next.kind === "symlink" ? follow(next) : next;
    }

    if (current.kind === "symlink") throw new Error(`Unresolved source link: ${link.path}.`);
    resolving.delete(link.path);
    resolved.set(link.path, current);
    return current;
  }

  function addDirectoryEdge(parent: string, child: string): void {
    const children = directoryEdges.get(parent) ?? [];
    children.push(child);
    directoryEdges.set(parent, children);
  }

  for (const entry of entries.values()) {
    const target = entry.kind === "symlink" ? follow(entry) : entry;
    if (target.kind === "directory" && entry.path !== "") {
      addDirectoryEdge(parentPath(entry.path), target.path);
    }
  }

  const active = new Set<string>();
  const visited = new Set<string>();
  function visit(path: string): void {
    if (active.has(path)) throw new Error(`Cyclic source directory link at ${path || "."}.`);
    if (visited.has(path)) return;
    active.add(path);
    for (const child of directoryEdges.get(path) ?? []) visit(child);
    active.delete(path);
    visited.add(path);
  }
  visit(root.path);
}

function inspectSource(root: string) {
  const entries = new Map<string, Entry>();
  const inodeGroups = new Map<string, RegularFile[]>();

  function scan(path: string): void {
    const absolute = join(root, path);
    const stat = lstatSync(absolute, { bigint: true });
    const mode = Number(stat.mode & 0o777n);
    if (stat.isDirectory()) {
      entries.set(path, { path, kind: "directory", mode });
      for (const name of readdirSync(absolute).sort()) scan(path ? `${path}/${name}` : name);
    } else if (stat.isFile()) {
      const inode = `${stat.dev}:${stat.ino}`;
      const file: RegularFile = { path, kind: "file", mode, inode, linkCount: stat.nlink };
      entries.set(path, file);
      const group = inodeGroups.get(inode) ?? [];
      group.push(file);
      inodeGroups.set(inode, group);
    } else if (stat.isSymbolicLink()) {
      entries.set(path, { path, kind: "symlink", target: readlinkSync(absolute) });
    } else {
      throw new Error(`Unsupported source entry: ${absolute}.`);
    }
  }

  scan("");
  const rootEntry = entries.get("");
  if (rootEntry?.kind !== "directory") throw new Error("Expected a real source directory.");
  const firstFileByInode = new Map<string, string>();
  for (const [inode, group] of inodeGroups) {
    if (group.some(({ linkCount }) => linkCount !== BigInt(group.length))) {
      throw new Error(`Source hard link has names outside the snapshot: ${group[0].path}.`);
    }
    firstFileByInode.set(inode, group[0].path);
  }
  validateSymbolicLinks(entries, rootEntry);
  return { entries, firstFileByInode };
}

export function copySource(source: string, destination: string): void {
  const { entries, firstFileByInode } = inspectSource(source);
  const directories: Directory[] = [];
  for (const entry of entries.values()) {
    const to = join(destination, entry.path);
    switch (entry.kind) {
      case "directory":
        mkdirSync(to, { mode: 0o700 });
        directories.push(entry);
        break;
      case "symlink":
        symlinkSync(entry.target, to);
        break;
      case "file": {
        const first = firstFileByInode.get(entry.inode);
        if (first === undefined) throw new Error(`Missing source inode group: ${entry.path}.`);
        if (first === entry.path) {
          copyFileSync(join(source, entry.path), to, constants.COPYFILE_EXCL);
          chmodSync(to, entry.mode);
        } else {
          linkSync(join(destination, first), to);
        }
        break;
      }
    }
  }
  for (const directory of directories.reverse()) {
    chmodSync(join(destination, directory.path), directory.mode);
  }
}

export function sourceDigest(root: string): string {
  const { entries, firstFileByInode } = inspectSource(root);
  const hash = createHash("sha256");
  for (const entry of entries.values()) {
    const { path, kind } = entry;
    if (kind === "directory") {
      hash.update(JSON.stringify([path, kind, entry.mode]));
    } else if (kind === "symlink") {
      hash.update(JSON.stringify([path, kind, entry.target]));
    } else {
      const first = firstFileByInode.get(entry.inode);
      const bytes = first === path
        ? createHash("sha256").update(readFileSync(join(root, path))).digest("hex")
        : null;
      hash.update(JSON.stringify([path, kind, entry.mode, first, bytes]));
    }
  }
  return hash.digest("hex");
}
