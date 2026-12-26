import { createHash } from "node:crypto";
import { closeSync, openSync, readFileSync, readSync, statSync } from "node:fs";

type FileReference = { path: string } | { unavailable: string } | null;

function archiveDigest(file: FileReference): string | null {
  if (!file || "unavailable" in file) return null;
  try {
    if (!statSync(file.path).isFile()) return null;
    const fd = openSync(file.path, "r");
    try {
      const buffer = Buffer.alloc(64 * 1024);
      const hash = createHash("sha256");
      for (;;) {
        const size = readSync(fd, buffer, 0, buffer.length, null);
        if (size === 0) return hash.digest("hex");
        hash.update(buffer.subarray(0, size));
      }
    } finally {
      closeSync(fd);
    }
  } catch {
    return null;
  }
}

function checksum(file: FileReference) {
  if (!file || "unavailable" in file) return null;
  try {
    const stat = statSync(file.path);
    if (!stat.isFile()) return null;
    if (stat.size !== 64 + "  submission.tar\n".length) return "malformed";
    return /^([a-f0-9]{64})  submission\.tar\n$/.exec(readFileSync(file.path, "utf8"))?.[1] ?? "malformed";
  } catch {
    return null;
  }
}

export function checkSubmission(archive: FileReference, digest: FileReference) {
  const recorded = checksum(digest);
  const expectedSha256 = recorded === "malformed" ? null : recorded;
  const actualSha256 = archiveDigest(archive);
  const observations = { expectedSha256, actualSha256 };
  const gaps = [];
  if (actualSha256 === null) gaps.push("archive");
  if (expectedSha256 === null) gaps.push(recorded === "malformed" ? "malformed checksum" : "checksum");
  if (gaps.length) {
    return { ...observations, state: "unavailable", reason: "Cannot verify submission: " + gaps.join(" and ") };
  }
  if (expectedSha256 !== actualSha256) {
    return { ...observations, state: "mismatch", reason: "Submission SHA-256 mismatch" };
  }
  return { ...observations, state: "matched", reason: null };
}
