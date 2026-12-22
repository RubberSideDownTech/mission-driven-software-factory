import { chmodSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export const messageLimit = 96 * 1024 * 1024;

type Entry = { path: string; mode: number; bytes: string | null };

export function pack(root: string) {
  const entries: Entry[] = [];
  let remaining = messageLimit;
  function visit(path: string) {
    const target = join(root, path);
    const stat = lstatSync(target);
    const mode = stat.mode & 0o777;
    remaining -= Buffer.byteLength(path) + 64 + (stat.isFile() ? Math.ceil(stat.size / 3) * 4 : 0);
    if (remaining < 0) throw new Error("Grader transfer too large");
    if (stat.isDirectory()) {
      entries.push({ path, mode, bytes: null });
      for (const name of readdirSync(target)) visit(join(path, name));
    } else if (stat.isFile() && stat.nlink === 1 && path !== "") {
      entries.push({ path, mode, bytes: readFileSync(target, "base64") });
    } else {
      throw new Error("Expected regular files and directories for grading");
    }
  }
  visit("");
  return entries;
}

export function unpack(entries: unknown, root: string, receipts: readonly string[] = []) {
  if (!Array.isArray(entries) || !entries.length) throw new Error("Missing grader tree");
  const directories = new Map<string, number>();
  for (const [index, entry] of entries.entries()) {
    const { path, mode, bytes } = entry;
    if (typeof path !== "string" || !Number.isInteger(mode) || mode < 0 || mode > 0o777 ||
        (index === 0 ? path !== "" || bytes !== null :
          path.split("/").some(part => !part || part === "." || part === ".." || part.includes("\0")))) {
      throw new Error("Invalid grader entry");
    }
    const target = join(root, path);
    if (bytes === null) {
      if (!path) {
        if (mkdirSync(root, { recursive: true, mode: 0o700 })) directories.set(root, mode);
        if (!lstatSync(root).isDirectory() || readdirSync(root).some(name => !receipts.includes(name))) throw new Error("Expected empty directory");
      } else {
        mkdirSync(target, { mode: 0o700 });
        directories.set(target, mode);
      }
    } else {
      if (typeof bytes !== "string") throw new Error("Missing file content");
      const data = Buffer.from(bytes, "base64");
      if (data.toString("base64") !== bytes) throw new Error("Invalid file content");
      writeFileSync(target, data, { flag: "wx", mode: 0o600 });
      chmodSync(target, mode);
    }
  }
  for (const [dir, mode] of Array.from(directories).reverse()) chmodSync(dir, mode);
}
