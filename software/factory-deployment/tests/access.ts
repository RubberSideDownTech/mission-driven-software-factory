import { randomUUID } from "node:crypto"
import { createHost, webSocketLink } from "@earendil-works/chord"
import {
  BACKGROUND_CONTEXT, LINK_PROTOCOL, Me, PI_WORKSPACE, TOKEN_PROTOCOL,
  Workspace, until, withAbortSignal, type PiRoamPrincipal, type SessionId
} from "@earendil-works/pi-roam/v1"
import { AgentConversation, ROOT_MAIN, SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions"
import { WebSocket } from "ws"
import type { Running } from "../server.ts"

export async function visit({ owner }: Running) {
  const origin = owner.origin
  const url = "ws://" + owner.host + "/chord"
  const visitor = new WebSocket(url, [LINK_PROTOCOL], { origin, handshakeTimeout: 5000 })
  const denied = await new Promise<boolean>((resolve, reject) => {
    visitor.on("unexpected-response", (_, response) => {
      response.destroy()
      resolve(response.statusCode === 401)
    })
    visitor.on("open", () => { visitor.close(); resolve(false) })
    visitor.on("error", () => reject(new Error("Visitor probe failed")))
  })
  if (!denied) throw new Error("Expected explicit denial of the unauthenticated connection")
  const response = await fetch(origin + owner.pathname, {
    method: "POST", redirect: "error", headers: { origin, "content-type": "application/json" },
    body: JSON.stringify({ token: owner.hash.slice(1) }), signal: AbortSignal.timeout(5000)
  })
  if (!response.ok) throw new Error("Test owner sign-in failed")
  const { token } = await response.json().catch(() => { throw new Error("Invalid owner sign-in response") }) as { token?: string }
  if (!token) throw new Error("Missing test sign-in")
  const socket = new WebSocket(url, [LINK_PROTOCOL, TOKEN_PROTOCOL + token], { origin, handshakeTimeout: 5000 })
  const host = createHost<PiRoamPrincipal>({
    onError: error => { throw new Error("Roam connection failed: " + error.kind) }
  })
  const ctx = withAbortSignal(AbortSignal.timeout(45000), BACKGROUND_CONTEXT)
  async function close() {
    socket.terminate()
    await host.close(BACKGROUND_CONTEXT)
  }
  try {
    host.connect(webSocketLink(socket), { principal: { kind: "server" } }, ctx)
    await host.load([], ctx)
    const me = await host.get(Me, {}, ctx)
    const person = await until(me.me, () => true, ctx)
    if (person.kind !== "person" || !person.owner) throw new Error("Expected the owner")
    const root = await host.get(Workspace, { workspace: PI_WORKSPACE }, ctx)
    const info = await until(root.info, () => true, ctx)
    if (!info.present) throw new Error("Owner cannot access the root")
    const children = await until(root.children, () => true, ctx)
    const conversation = (session: SessionId) => host.get(AgentConversation, { session, conversation: ROOT_MAIN }, ctx)
    return {
      owner: person.person, root: info.workspace, setting: info.showsThings, children, close,
      async save() {
        if (!root.setShowsThings || !root.makeWorkspace) throw new Error("Missing owner permissions")
        const setting = !info.showsThings
        await root.setShowsThings({ shown: setting }, ctx)
        const result = await root.makeWorkspace({
          kind: SessionWorkspace.name, name: "Release rehearsal", input: { shared: false }
        }, ctx)
        const session = result.workspace as SessionId
        const chat = await conversation(session)
        const message = randomUUID()
        if (!chat.submit) throw new Error("Cannot send a test message")
        await chat.submit({ parts: [message], to: "people", whenBusy: "followUp", requestId: randomUUID() }, ctx)
        return { owner: person.person, root: info.workspace, setting, session, message }
      },
      async messages(session: SessionId) {
        const chat = await conversation(session)
        if (!chat.entries) throw new Error("Cannot read the test conversation")
        return chat.entries({ limit: 10 }, ctx)
      }
    }
  } catch (error) {
    await close()
    throw error
  }
}
