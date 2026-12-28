import { createServer, type Socket } from 'node:net'

export const id = 'test-17'

export class Pipeline {
  authorized = false
  drop = false
  fault = ''
  monthlyUsd: number | null = null
  starts = 0
  calls: unknown[] = []
  state = 'pending'
  resources: string[] = []
  server = createServer(socket => {
    socket.on('error', () => socket.destroy())
    socket.setTimeout(3000, () => socket.destroy())
    let text = ''
    socket.setEncoding('utf8')
    socket.on('data', part => {
      text += part
      if (text.length > 1024) return socket.destroy()
      if (!text.endsWith('\n')) return
      socket.pause()
      try {
        this.receive(socket, JSON.parse(text))
      } catch {
        socket.destroy()
      }
    })
  })

  receive(socket: Socket, request: { action: string; id: string }) {
    this.calls.push(request)
    if (request?.id !== id || !['status', 'deploy'].includes(request.action) || Object.keys(request).length !== 2) {
      return socket.end()
    }
    let result = 'report'
    if (request.action === 'deploy') {
      if (!this.authorized) {
        result = 'refused'
        this.state = 'refused'
      } else if (this.starts) {
        result = 'existing'
      } else {
        result = 'submitted'
        this.starts++
        this.state = 'accepted'
        if (this.drop) return socket.end()
      }
    }
    const record = {
      id, target: 'lab-west', release: 'F1', mode: 'simulation', result,
      state: this.state, resources: this.resources, monthlyUsd: this.monthlyUsd
    }
    switch (this.fault) {
      case 'an empty reply': return socket.end()
      case 'an incomplete record': return socket.end(JSON.stringify({ ...record, resources: undefined }))
      case 'a different request ID': record.id = 'other'; break
      case 'an unexpected submission': record.result = 'submitted'; break
      case 'a raw service error': return socket.end('PRIVATE-ERROR')
    }
    socket.end(JSON.stringify(record))
  }
}
