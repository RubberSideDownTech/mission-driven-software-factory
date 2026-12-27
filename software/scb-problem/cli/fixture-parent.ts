import {
  closeSync, constants, fstatSync, lstatSync, mkdirSync, mkdtempSync, openSync,
  realpathSync, renameSync, rmdirSync, rmSync,
} from "node:fs";
import { basename, dirname, join } from "node:path";

type Fixture = { name: string; handle: number };

function restoreFixtures(inputs: Fixture[], view: string, shared: string) {
  for (const { name, handle } of inputs) {
    const path = join(view, name);
    const current = lstatSync(path, { bigint: true });
    const original = fstatSync(handle, { bigint: true });
    if (!current.isDirectory() || current.dev !== original.dev || current.ino !== original.ino) {
      throw new Error("Active fixture replaced during grading");
    }
    renameSync(path, join(shared, name));
  }
}

async function presentSession<T>(session: string, inputs: Fixture[], run: (grants: string[]) => Promise<T>) {
  const staging = mkdtempSync(join(dirname(session), ".scb-command-"));
  const shared = join(staging, "shared");
  const view = join(staging, "private");
  mkdirSync(view, { mode: 0o700 });
  const moved: Fixture[] = [];
  renameSync(session, shared);
  try {
    for (const input of inputs) {
      renameSync(join(shared, input.name), join(view, input.name));
      moved.push(input);
    }
    renameSync(view, session);
    try {
      return await run([session]);
    } finally {
      renameSync(session, view);
    }
  } finally {
    try {
      restoreFixtures(moved, view, shared);
    } finally {
      renameSync(shared, session);
    }
    rmSync(view, { recursive: true });
    rmdirSync(staging);
  }
}

export async function withPrivateFixtureParent<T>(fixtures: string[], run: (grants: string[]) => Promise<T>) {
  if (!fixtures.length) return run([]);
  const session = dirname(fixtures[0]);
  const inputs: Fixture[] = [];
  try {
    for (const path of fixtures) {
      if (dirname(path) !== session || realpathSync(path) !== path) {
        throw new Error("Expected real fixtures from one pytest session");
      }
      inputs.push({ name: basename(path), handle: openSync(path, constants.O_DIRECTORY | constants.O_NOFOLLOW) });
    }
    return await presentSession(session, inputs, run);
  } finally {
    for (const { handle } of inputs) closeSync(handle);
  }
}
