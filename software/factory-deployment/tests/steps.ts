import { strict as assert } from "node:assert"
import { mkdir, mkdtemp, rename, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { After, Before, Given, Then, When, World, setDefaultTimeout, setWorldConstructor } from "@cucumber/cucumber"
import { start, starting, candidate, type Running } from "../server.ts"
import { rehearseRecovery } from "../upgrade.ts"
import { visit } from "./access.ts"

type Connection = Awaited<ReturnType<typeof visit>>
type Saved = Awaited<ReturnType<Connection["save"]>>

async function verify(connection: Connection, saved: Saved) {
  assert.equal(connection.root, saved.root, "Not the original installation")
  assert.equal(connection.owner, saved.owner)
  assert.equal(connection.setting, saved.setting)
  assert.ok(connection.children.rows.some(row =>
    row.workspace === saved.session && row.presence.kind === "present" && row.presence.access.private))
  const page = await connection.messages(saved.session)
  assert.ok(page.items.some(entry => {
    const chat = entry as { kind: string, data?: { said: string, author: { person: string } } }
    return chat.kind === "pi.sessions.chat" && chat.data?.said === saved.message && chat.data.author.person === saved.owner
  }), "Saved message not found")
  return "verified" as const
}

class Rehearsal extends World {
  directory!: string
  get original() { return join(this.directory, "original") }
  running?: Running
  connection?: Connection
  saved!: Saved
  upgrade?: () => Promise<Running>
  firstVersion!: string

  async inspect(server: Running) {
    const page = await visit(server)
    this.log("Running Roam " + server.version + ": owner authenticated, visitor denied (401)")
    return page
  }

  async boot(server: Running) {
    this.running = server
    this.connection = await this.inspect(server)
  }

  async stop() {
    const { connection, running } = this
    this.connection = undefined
    this.running = undefined
    try {
      await connection?.close()
    } finally {
      await running?.stop()
    }
  }

  async prepare() {
    this.upgrade = await rehearseRecovery(this.directory, async server => {
      const page = await this.inspect(server)
      try {
        return await verify(page, this.saved)
      } finally {
        await page.close()
      }
    })
  }
}

setWorldConstructor(Rehearsal)
setDefaultTimeout(150000)

Before(async function (this: Rehearsal) {
  this.directory = await mkdtemp(join(tmpdir(), "rehearse-"))
  await mkdir(this.original, { mode: 0o700 })
})

After(async function (this: Rehearsal) {
  try {
    await this.stop()
  } finally {
    if (this.directory) await rm(this.directory, { recursive: true, force: true })
  }
})

Given("a fresh installation of the starting release", async function (this: Rehearsal) {
  const server = await start(starting, join(this.original, "roam"))
  this.firstVersion = server.version
  await this.boot(server)
})

Then("the owner signs in, no missions, sessions or workers exist and a visitor is denied", function (this: Rehearsal) {
  assert.ok(this.running?.noWorkers)
  assert.deepEqual(this.connection?.children, { rows: [], moreAfter: false })
})

When("the owner saves a conversation and changes a setting", async function (this: Rehearsal) {
  this.saved = await this.connection!.save()
})

When("the same release restarts with its saved data", async function (this: Rehearsal) {
  await this.stop()
  await this.boot(await start(starting, join(this.original, "roam")))
})

Then("the same owner can read the message and setting but a visitor is denied", async function (this: Rehearsal) {
  await verify(this.connection!, this.saved)
})

When("I restore a separate copy of the stopped installation on the old release", async function (this: Rehearsal) {
  await this.stop()
  await this.prepare()
})

Then("the same owner, message, setting and visitor denial are verified before upgrading", function (this: Rehearsal) {
  assert.ok(this.upgrade)
})

When("the newer release starts on the original installation", async function (this: Rehearsal) {
  assert.ok(this.upgrade)
  await this.boot(await this.upgrade())
})

Then("the running release has changed to the selected version", function (this: Rehearsal) {
  assert.equal(this.running?.version, candidate.version)
  assert.notEqual(this.firstVersion, candidate.version)
})

When("only a blank store is available for recovery", async function (this: Rehearsal) {
  await this.stop()
  await rename(this.original, join(this.directory, "unavailable"))
  await mkdir(this.original, { mode: 0o700 })
})

Then("the persistence check rejects the restored installation and blocks the upgrade", async function (this: Rehearsal) {
  await assert.rejects(this.prepare(), /Not the original installation/)
  assert.equal(this.upgrade, undefined)
})
