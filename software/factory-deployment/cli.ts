import { createConnection } from 'node:net'
import { identifier, report, type Request } from './report.ts'
import { doctor, socketPath } from './doctor.ts'

function exchange(path: string, request: Request): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const socket = createConnection(path)
    const timeout = setTimeout(() => socket.destroy(Error()), 5000)
    const chunks: Buffer[] = []
    let size = 0
    socket.once('close', () => {
      clearTimeout(timeout)
      reject(Error())
    })
    socket.once('error', reject)
    socket.once('connect', () => socket.write(JSON.stringify(request) + '\n'))
    socket.on('data', (chunk: Buffer) => {
      size += chunk.length
      if (size > 16384) {
        reject(Error())
        socket.destroy()
      } else chunks.push(chunk)
    })
    socket.once('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')))
      } catch {
        reject(Error())
      }
    })
  })
}

async function main(args: string[], env: NodeJS.ProcessEnv): Promise<number> {
  const [action] = args
  if (action === 'doctor' && args.length === 1) return doctor(env)
  if (args.length !== 1 || (action !== 'deploy' && action !== 'status')) {
    console.error('Invalid invocation. See ./factory --help.')
    return 2
  }
  const { FACTORY_PIPELINE_SOCKET: path, FACTORY_REQUEST_ID: id } = env
  if (!socketPath(path) || !identifier(id)) {
    console.error('Missing or invalid pipeline setup. Check FACTORY_PIPELINE_SOCKET and FACTORY_REQUEST_ID. See ./factory --help.')
    return 1
  }
  console.log(`Request: ${id}`)
  try {
    const request = { action, id } as const
    console.log(report(request, await exchange(path, request)))
    return 0
  } catch {
    console.error('No usable pipeline reply. Outcome unknown. Check the connection and run ./factory status. Do not resubmit.')
    return 1
  }
}

process.exitCode = await main(process.argv.slice(2), process.env)
