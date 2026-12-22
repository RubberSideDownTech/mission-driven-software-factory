import { expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { Transfer } from "../../available-assembly-lines/plain-doer/transfer.ts";
import { uploadGrade } from "./upload.ts";

test("repeat the identical failed slice without repeating the grading marker", async () => {
  const root = mkdtempSync(join(tmpdir(), "grade-retry-"));
  try {
    const path = join(root, "archive");
    writeFileSync(path, Buffer.alloc(1024 * 1024 + 1, 42));
    const transfer = Transfer.fromArchive(path);
    const sent: string[] = [];
    const retries: number[] = [];
    await expect(uploadGrade(transfer, root, async (local, dest) => {
      sent.push(dest.slice(transfer.remote.length));
      if (dest.endsWith("chunk-1")) {
        expect(readFileSync(local).equals(Buffer.from([42]))).toBe(true);
        if (sent.length === 2) throw new Error("copy interrupted");
      }
      if (dest.endsWith("ready")) throw new Error("ambiguous marker delivery");
    }, index => retries.push(index))).rejects.toThrow("ambiguous marker delivery");
    expect(retries).toEqual([1]);
    expect(sent).toEqual(["/chunk-0", "/chunk-1", "/chunk-1", "/ready"]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

for (const fail of [false, true]) {
  test(fail ? "a failed chunk withholds the ready marker" : "only publish readiness after all chunks arrive intact", async () => {
    const work = mkdtempSync(join(tmpdir(), "grade-transfer-"));
    try {
      const archive = join(work, "package");
      const data = Buffer.concat(Array.from({ length: 9 }, (_, i) => Buffer.alloc(1024 * 1024 - 1, i)));
      writeFileSync(archive, data);
      const transfer = Transfer.fromArchive(archive);
      const received: Buffer[] = [];
      let marker: string | undefined;
      const sending = uploadGrade(transfer, work, async (path, destination, first) => {
        if (destination.endsWith("/ready")) {
          expect(Buffer.concat(received).equals(data)).toBe(true);
          marker = readFileSync(path, "utf8").trim();
          return;
        }
        const index = Number(destination.split("chunk-")[1]);
        expect(first).toBe(index === 0);
        if (fail && index === 2) throw new Error("copy failed");
        await Bun.sleep(9 - index);
        received[index] = readFileSync(path);
      });
      if (fail) await expect(sending).rejects.toThrow(/chunk 2/);
      else await sending;
      expect(marker).toBe(fail ? undefined : transfer.digest);
    } finally {
      rmSync(work, { recursive: true, force: true });
    }
  });
}
