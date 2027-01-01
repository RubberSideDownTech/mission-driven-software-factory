import { appendFileSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { Duplex, Readable, Writable } from 'node:stream'
import type { Socket } from 'node:net'
import ssh from 'ssh2'

const home = process.env.HOME!
const fault = process.env.FAULT
const args = process.argv.slice(2)
const keyFile = join(home, 'fixture')
appendFileSync(join(home, 'calls'), JSON.stringify(args) + '\n')
console.error('PRIVATE TUNNEL DETAIL')

if (args[2] === 'get-guest-attributes') {
  if (fault === 'a denied guest attributes read') process.exit(1)
  const keys = ssh.utils.generateKeyPairSync('ed25519')
  writeFileSync(keyFile, keys.private, { mode: 0o600 })
  const row = { namespace: 'hostkeys', key: 'ssh-ed25519', value: keys.public.split(' ')[1] }
  if (fault === 'a malformed SSH host key') row.value = 'A'.repeat(68)
  if (fault === 'a host key with extra lines') row.value += '\nPRIVATE PROVIDER DETAIL'
  if (fault === 'a key in the wrong namespace') row.namespace = 'other'
  const rows = fault === 'a missing SSH host key' ? [] : [row]
  if (fault === 'a duplicate SSH host key') rows.push(row)
  console.log(JSON.stringify(rows))
} else {
  writeFileSync(join(home, 'attempt'), String(process.pid))
  if (fault === 'a denied IAP connection') process.exit(1)
  if (fault === 'a stalled SSH handshake') await new Promise(resolve => setTimeout(resolve, 30_000))
  if (fault === 'a dropped SSH handshake') {
    console.log('SSH-2.0-PRIVATE TUNNEL DETAIL')
    process.exit(0)
  }
  const key = fault === 'a different SSH server' ? ssh.utils.generateKeyPairSync('ed25519').private : readFileSync(keyFile)
  const server = new ssh.Server({ hostKeys: [key] }, client => {
    client.on('error', () => {})
    client.on('authentication', request => {
      writeFileSync(join(home, 'login'), request.method)
      request.reject()
    })
  })
  const pipes = Duplex.from({ readable: Readable.toWeb(process.stdin), writable: Writable.toWeb(process.stdout) })
  server.injectSocket(pipes as Socket)
}
