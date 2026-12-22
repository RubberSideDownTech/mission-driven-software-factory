import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { chunksOf, type Transfer } from "../../available-assembly-lines/plain-doer/transfer.ts";

export async function uploadGrade(transfer: Transfer, work: string,
  send: (path: string, destination: string, first: boolean) => Promise<void>) {
  const chunks = chunksOf(transfer.archive);
  let count = 0;
  let failed = false;
  async function upload(slot: number) {
    const local = join(work, "upload-" + slot);
    while (!failed) {
      const chunk = chunks.next();
      if (chunk.done) return;
      const index = count++;
      writeFileSync(local, chunk.value, { mode: 0o600 });
      try {
        await send(local, transfer.remote + "/chunk-" + index, index === 0);
      } catch {
        failed = true;
        throw new Error("Fabro grade transfer failed at chunk " + index);
      }
      if (index === 0) return;
    }
  }
  try {
    await upload(0);
    const results = await Promise.allSettled([0, 1, 2, 3].map(upload));
    for (const result of results) if (result.status === "rejected") throw result.reason;
    if (count !== transfer.chunks) throw new Error("Unexpected package length");
    const marker = join(work, "ready");
    writeFileSync(marker, transfer.digest + "\n", { flag: "wx", mode: 0o600 });
    await send(marker, transfer.remote + "/ready", false);
  } finally {
    chunks.return(undefined);
  }
}
