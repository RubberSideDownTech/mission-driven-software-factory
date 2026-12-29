import { chmodSync, constants, copyFileSync, linkSync, mkdirSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { inspectSource } from "../../scb-analysis/source-tree.ts";

export { sourceDigest } from "../../scb-analysis/source-tree.ts";

export function copySource(source: string, destination: string): void {
  const { entries, firstFileByInode } = inspectSource(source);
  const directories: { path: string; mode: number }[] = [];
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
