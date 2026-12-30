import { spawn } from 'node:child_process'
import { Duplex, Readable, Writable } from 'node:stream'
import ssh from 'ssh2'
import { resources, vm, type Target } from './trial.ts'

export function hostKey(attributes: unknown): Buffer | undefined {
  const keys = resources(attributes).filter(row => row.namespace === 'hostkeys' && row.key === 'ssh-ed25519')
  const value = keys[0]?.value
  if (keys.length !== 1 || typeof value !== 'string' || !/^[A-Za-z0-9+/]{68}$/.test(value)) return
  const key = ssh.utils.parseKey('ssh-ed25519 ' + value)
  if (key instanceof Error || key.type !== 'ssh-ed25519') return
  const blob = key.getPublicSSH()
  if (blob.toString('base64') === value) return blob
}

type Handshake = 'matched' | 'mismatch' | 'unknown'

export async function checkHost(t: Target, expected: Buffer): Promise<Handshake> {
  const timeout = Math.min(15_000, Date.parse(t.expires) - Date.now())
  if (timeout <= 0) return 'unknown'
  const tunnel = spawn('gcloud', ['compute', 'start-iap-tunnel', vm, '22', '--listen-on-stdin',
    '--zone=' + t.zone, '--project=' + t.project, '--quiet'], {
    stdio: ['pipe', 'pipe', 'ignore'], timeout, killSignal: 'SIGKILL',
    env: { ...process.env, CLOUDSDK_CORE_DISABLE_USAGE_REPORTING: 'true',
      CLOUDSDK_COMPONENT_MANAGER_DISABLE_UPDATE_CHECK: 'true' }
  })
  const closed = new Promise<void>(resolve => tunnel.once('close', () => resolve()))
  try {
    return await new Promise<Handshake>(resolve => {
      const failed = () => resolve('unknown')
      tunnel.on('error', failed)
      tunnel.once('close', failed)
      const sock = Duplex.from({ readable: Readable.toWeb(tunnel.stdout), writable: Writable.toWeb(tunnel.stdin) })
      sock.on('error', failed)
      const client = new ssh.Client()
      client.on('error', failed)
      client.once('close', failed)
      let pinned = false
      client.once('handshake', () => resolve(pinned ? 'matched' : 'unknown'))
      client.connect({
        sock, username: 'probe', authHandler: [], readyTimeout: timeout,
        algorithms: { serverHostKey: ['ssh-ed25519'] },
        hostVerifier(key: Buffer) {
          pinned = key.equals(expected)
          if (!pinned) resolve('mismatch')
          return pinned
        }
      })
    })
  } finally {
    tunnel.kill('SIGKILL')
    await closed
  }
}
