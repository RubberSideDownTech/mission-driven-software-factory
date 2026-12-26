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

type Hashes = { expectedSha256: string; actualSha256: string };
type MissingHash =
  | { expectedSha256: null; actualSha256: string | null }
  | { expectedSha256: string; actualSha256: null };

type SubmissionCheck =
  | ({ state: "matched"; reason: null } & Hashes)
  | ({ state: "mismatch"; reason: string } & Hashes)
  | ({ state: "unavailable"; reason: string } & MissingHash);

export function checkSubmission(archive: FileReference, digest: FileReference): SubmissionCheck {
  const recorded = checksum(digest);
  const actualSha256 = archiveDigest(archive);
  if (recorded === null || recorded === "malformed") {
    const missing = actualSha256 === null ? "archive and " : "";
    const problem = recorded === null ? "checksum" : "malformed checksum";
    return {
      state: "unavailable", expectedSha256: null, actualSha256,
      reason: "Cannot verify submission: " + missing + problem,
    };
  }
  if (actualSha256 === null) {
    return {
      state: "unavailable", expectedSha256: recorded, actualSha256,
      reason: "Cannot verify submission: archive",
    };
  }
  const hashes = { expectedSha256: recorded, actualSha256 };
  return recorded === actualSha256
    ? { ...hashes, state: "matched", reason: null }
    : { ...hashes, state: "mismatch", reason: "Submission SHA-256 mismatch" };
}
