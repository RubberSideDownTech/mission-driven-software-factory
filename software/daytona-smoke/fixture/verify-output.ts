import { closeSync, constants, fstatSync, openSync, readFileSync } from "node:fs";

const expectedOutput = Buffer.from("hello\n", "utf8");

export function matchesSmokeOutput(bytes: Uint8Array): boolean {
  return bytes.length === expectedOutput.length &&
    expectedOutput.every((byte, index) => bytes[index] === byte);
}

export function verifySmokeOutput(path: string): void {
  const file = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    if (!fstatSync(file).isFile()) throw new Error("Smoke output is not a regular file.");
    if (!matchesSmokeOutput(readFileSync(file))) {
      throw new Error("Smoke output must contain exactly hello followed by one LF.");
    }
  } finally {
    closeSync(file);
  }
}
