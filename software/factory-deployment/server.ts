import { execFile, spawn } from "node:child_process"
import { once } from "node:events"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createInterface } from "node:readline"
import { promisify } from "node:util"
import packages from "./package.json" with { type: "json" }

export const starting = {
  version: packages.dependencies["@earendil-works/pi-roam"],
  command: join(import.meta.dirname, "node_modules/@earendil-works/pi-roam/dist/pi-roam.js")
}
export const candidate = {
  version: packages.dependencies["candidate-roam"].split("@").at(-1)!,
  command: join(import.meta.dirname, "node_modules/candidate-roam/dist/pi-roam.js")
}
export type Release = typeof starting

export async function start(release: Release, store: string) {
  const home = await mkdtemp(join(tmpdir(), "home-"))
  const env = { HOME: home, TMPDIR: home, PATH: "/usr/bin:/bin" }
  const args = ["--dir", store]
  const port = process.env.REHEARSAL_PORT ?? "0"
  const child = spawn(process.execPath, [release.command, "server", ...args, "--port", port], {
    cwd: home, env, stdio: ["ignore", "pipe", "ignore"]
  })
  const exit = once(child, "exit")
  const startup = setTimeout(() => child.kill("SIGKILL"), 60000)
  async function stop() {
    clearTimeout(startup)
    child.kill("SIGTERM")
    const deadline = setTimeout(() => child.kill("SIGKILL"), 15000)
    try {
      const [code] = await exit
      if (code !== 0) throw new Error("Roam did not shut down cleanly")
    } finally {
      clearTimeout(deadline)
      await rm(home, { recursive: true, force: true })
    }
  }
  try {
    const lines = createInterface({ input: child.stdout })
    for await (const line of lines) {
      const link = line.match(/http:\/\/127\.0\.0\.1:\d+\/_pi-roam\/sign-in\/owner\/#[^\s]+/)
      if (!link) continue
      const owner = new URL(link[0])
      const { stdout } = await promisify(execFile)(process.execPath, [release.command, "status", ...args],
        { env, cwd: home, timeout: 10000 }).catch(() => { throw new Error("Roam status unavailable") })
      const field = (name: string) => stdout.match(new RegExp("^\\s*" + name + "\\s+(\\S+)", "m"))?.[1]
      const version = field("version")
      if (version !== release.version || field("pid") !== String(child.pid) || field("port") !== owner.port) {
        throw new Error("Running server does not match the selected release, process and port")
      }
      clearTimeout(startup)
      return { version, owner, noWorkers: field("workers") === "none", stop }
    }
    throw new Error("Roam did not return its private owner link")
  } catch (error) {
    await stop().catch(() => {})
    throw error
  }
}

export type Running = Awaited<ReturnType<typeof start>>
