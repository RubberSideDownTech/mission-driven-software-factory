import { cp, rename } from "node:fs/promises"
import { join } from "node:path"
import semver from "semver"
import { starting, candidate, start, type Running } from "./server.ts"

export async function rehearseRecovery(
  directory: string,
  verify: (restored: Running) => Promise<"verified">
) {
  if (!semver.gt(candidate.version, starting.version)) throw new Error("Expected a newer Roam release")
  const original = join(directory, "original")
  const offline = join(directory, "offline")
  const snapshot = join(directory, "snapshot")
  const restore = join(directory, "restored")
  const copy = { recursive: true, force: false, errorOnExist: true }

  await rename(original, offline)
  try {
    await cp(offline, snapshot, copy)
    await cp(snapshot, restore, copy)
    const restored = await start(starting, join(restore, "roam"))
    try {
      if (await verify(restored) !== "verified") throw new Error("Missing recovery evidence")
    } finally {
      await restored.stop()
    }
  } finally {
    await rename(offline, original)
  }
  return async () => start(candidate, join(original, "roam"))
}
