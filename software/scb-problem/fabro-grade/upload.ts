import { GradeDeadline } from "../cli/experiment-time.ts";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { chunksOf, type Transfer } from "../../available-assembly-lines/plain-doer/transfer.ts";

export async function uploadGrade(transfer: Transfer, work: string,
  send: (path: string, destination: string, first: boolean) => Promise<void>,
  onRetry: (index: number) => void = () => {}) {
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
      const destination = transfer.remote + "/chunk-" + index;
      for (let attempt = 1; ; attempt++) {
        try {
          await send(local, destination, index === 0);
          break;
        } catch (error) {
          if (error instanceof GradeDeadline) {
            failed = true;
            throw error;
          }
          if (index === 0 || attempt === 3 || failed) {
            failed = true;
            throw new Error("Fabro grade transfer failed at chunk " + index);
          }
          onRetry(index);
          await Bun.sleep(250 * attempt);
        }
      }
      if (index === 0) return;
    }
  }
  try {
    await upload(0);
    const results = await Promise.allSettled([0, 1, 2, 3].map(upload));
    for (const result of results) {
      if (result.status === "rejected" && result.reason instanceof GradeDeadline) throw result.reason;
    }
    for (const result of results) if (result.status === "rejected") throw result.reason;
    if (count !== transfer.chunks) throw new Error("Unexpected package length");
    const marker = join(work, "ready");
    writeFileSync(marker, transfer.digest + "\n", { flag: "wx", mode: 0o600 });
    await send(marker, transfer.remote + "/ready", false);
  } finally {
    chunks.return(undefined);
  }
}
