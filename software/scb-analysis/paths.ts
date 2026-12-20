import { accessSync, constants, lstatSync, realpathSync, statSync } from "node:fs";
import { dirname, isAbsolute, join, relative, sep } from "node:path";

export function isWithin(directory: string, path: string): boolean {
  const suffix = relative(directory, path);
  return suffix !== ".." && !suffix.startsWith(`..${sep}`) && !isAbsolute(suffix);
}

export class InvalidDirectoryPath extends Error {}

export function directoryLocation(path: string, { allowMissing = false } = {}): string {
  if (path.includes("\0")) throw new InvalidDirectoryPath("Directory path contains a NUL byte.");
  let current = isAbsolute(path) ? sep : realpathSync(process.cwd());
  let missing = false;
  for (const component of path.split(sep)) {
    if (component === "") continue;
    if (component === "." || component === "..") {
      if (!missing) accessSync(current, constants.X_OK);
      if (component === "..") {
        if (missing) throw new InvalidDirectoryPath("Cannot traverse '..' after a missing directory.");
        current = dirname(current);
      }
      continue;
    }

    const next = join(current, component);
    if (!missing) {
      try {
        lstatSync(next);
      } catch (error) {
        if (!allowMissing || (error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
        missing = true;
      }
    }
    current = missing ? next : realpathSync(next);
    if (!missing && !statSync(current).isDirectory()) {
      throw new InvalidDirectoryPath("A path component is not a directory.");
    }
  }
  return current;
}
