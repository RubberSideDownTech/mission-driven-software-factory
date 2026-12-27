import {
  closeSync, constants, fstatSync, lstatSync, mkdirSync, mkdtempSync, openSync,
  readdirSync, realpathSync, renameSync, rmdirSync,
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

function outputNames(directory: string) {
  return readdirSync(directory, { encoding: "buffer" }).map(bytes => {
    const name = bytes.toString("utf8");
    if (!Buffer.from(name).equals(bytes)) throw new Error("Unsafe sibling filename");
    return name;
  });
}

function checkOutputTree(directory: string) {
  for (const name of outputNames(directory)) {
    const path = join(directory, name);
    const entry = lstatSync(path);
    if (entry.isDirectory()) checkOutputTree(path);
    else if (!entry.isFile() || entry.nlink !== 1) throw new Error("Unsafe sibling output entry");
  }
}

function deliverOutputs(inputs: Fixture[], view: string, shared: string) {
  const names = outputNames(view);
  const reserved = new Set(readdirSync(shared));
  for (const name of names) {
    const path = join(view, name);
    const derived = inputs.some(input => name.startsWith(input.name) && /^[._-][A-Za-z._-]+$/.test(name.slice(input.name.length)));
    if (!derived || name.endsWith("current") || reserved.has(name) || !lstatSync(path).isDirectory()) {
      throw new Error("Unsafe sibling output directory");
    }
    checkOutputTree(path);
  }
  for (const name of names) renameSync(join(view, name), join(shared, name));
  return names.length;
}

async function presentSession<T>(session: string, inputs: Fixture[], run: (grants: string[]) => Promise<T>) {
  const staging = mkdtempSync(join(dirname(session), ".scb-command-"));
  const shared = join(staging, "shared");
  const view = join(staging, "private");
  mkdirSync(view, { mode: 0o700 });
  const moved: Fixture[] = [];
  let result: T;
  renameSync(session, shared);
  try {
    for (const input of inputs) {
      renameSync(join(shared, input.name), join(view, input.name));
      moved.push(input);
    }
    renameSync(view, session);
    try {
      result = await run([session]);
    } finally {
      renameSync(session, view);
    }
  } finally {
    try {
      restoreFixtures(moved, view, shared);
    } finally {
      renameSync(shared, session);
    }
  }
  const siblingOutputs = deliverOutputs(inputs, view, session);
  rmdirSync(view);
  rmdirSync(staging);
  return { result, siblingOutputs };
}

export async function withPrivateFixtureParent<T>(fixtures: string[], run: (grants: string[]) => Promise<T>) {
  if (!fixtures.length) return { result: await run([]), siblingOutputs: 0 };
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
