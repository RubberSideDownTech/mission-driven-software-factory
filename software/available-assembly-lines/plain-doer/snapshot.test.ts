import { expect, test } from "bun:test";
import { parseSourceArtifact } from "./snapshot";

const encoded = (text: string) => Buffer.from(text).toString("base64");
const dir = (path: string) => `d\t${encoded(path)}\n`;
const file = (path: string, mode = "755", bytes = "AA3/") => `f\t${encoded(path)}\t${mode}\t${bytes}\n`;
const root = dir("source");

test("decodes a source tree without writing it", () => {
  expect(parseSourceArtifact(root)).toEqual([]);
  expect(parseSourceArtifact(root + dir("source/docs") + file("source/docs/notes 'a'.bin")
    + file("source/empty", "0644", ""))).toEqual([
    { kind: "directory", path: Buffer.from("docs") },
    { kind: "file", path: Buffer.from("docs/notes 'a'.bin"), mode: 0o700, bytes: Buffer.from([0, 13, 255]) },
    { kind: "file", path: Buffer.from("empty"), mode: 0o600, bytes: Buffer.alloc(0) },
  ]);
});

test("directory identity and child paths use exact filename bytes", () => {
  const raw = Buffer.from("source/dir-\xff", "latin1");
  const rawDir = `d\t${raw.toString("base64")}\n`;
  const child = Buffer.concat([raw, Buffer.from("/child")]);
  const rawChild = `f\t${child.toString("base64")}\t644\tAA3/\n`;
  expect(parseSourceArtifact(root + rawDir + rawChild).map(record => record.path)).toEqual([
    raw.subarray("source/".length), child.subarray("source/".length),
  ]);
  expect(() => parseSourceArtifact(root + rawDir + file("source/dir-\ufffd/child"))).toThrow();
  expect(() => parseSourceArtifact(root + rawDir + rawDir)).toThrow();
});

test("rejects escapes, duplicate paths and children without a preceding directory", () => {
  for (const records of [
    file("assets/unrelated"),
    file("source/../unrelated"),
    file("source//unrelated"),
    file("source/null\0byte"),
    dir("source/docs") + file("source/docs"),
    file("source/docs/child") + dir("source/docs"),
    file("source/docs") + file("source/docs/child"),
  ]) {
    expect(() => parseSourceArtifact(root + records)).toThrow();
  }
});

test("rejects incomplete or unsupported encodings", () => {
  for (const text of [
    dir("assets"),
    root.trimEnd(),
    root + `l\t${encoded("source/link")}\n`,
    root + `d\t/w==\n`,
    root + file("source/bad-mode", "999"),
    root + file("source/bad-base64", "644", "YQ"),
    root + file("source/extra-field").trimEnd() + "\textra\n",
  ]) {
    expect(() => parseSourceArtifact(text)).toThrow();
  }
});
