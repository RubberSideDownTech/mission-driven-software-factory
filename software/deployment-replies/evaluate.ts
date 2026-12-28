import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { once } from 'node:events'
import { mkdtemp, rm } from 'node:fs/promises'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const states = {
  pending: 'Not submitted. Check the selected request before running ./factory deploy.',
  accepted: 'Not verified. Follow progress with ./factory status',
  running: 'Not verified. Follow progress with ./factory status',
  failed: 'Inspect the pipeline record',
  refused: 'Check operator authorization',
  unknown: 'Do not resubmit. Reconcile',
  verified: 'Review the verification record'
}

type State = keyof typeof states
type Reply = {
  id: string
  target: string
  release: string
  mode: string
  result: string
  state: State
  resources: string[] | null
  monthlyUsd: number | null
}

const accepted = new Set([
  'deploy/submitted/accepted', 'deploy/refused/refused',
  'deploy/existing/accepted', 'deploy/existing/running', 'deploy/existing/failed',
  'deploy/existing/unknown', 'deploy/existing/verified',
  ...Object.keys(states).map(state => 'status/report/' + state)
])

const id = 'case-42'
const sample = {
  id, target: 'east-2', release: 'r18', mode: 'simulation', resources: ['vm-4'], monthlyUsd: 9
}
type Case = { action: string; reply: Reply; usable: boolean }

function* examples(): Generator<Case> {
  for (const action of ['status', 'deploy']) {
    for (const result of ['report', 'submitted', 'existing', 'refused']) {
      for (const state of Object.keys(states) as State[]) {
        for (const mode of ['simulation', 'live']) {
          const reply = { ...sample, mode, result, state }
          const usable = accepted.has([action, result, state].join('/'))
          yield { action, reply, usable }
          if (usable && state === 'verified') {
            for (const change of [{ id: 'case-43' }, { resources: [] }, { resources: null }]) {
              yield { action, reply: { ...reply, ...change }, usable: false }
            }
          }
        }
      }
    }
  }
  const reply: Reply = { ...sample, result: 'report', state: 'unknown' }
  for (const resources of [null, []]) {
    for (const monthlyUsd of [null, 0]) {
      yield { action: 'status', reply: { ...reply, resources, monthlyUsd }, usable: true }
    }
  }
  for (const change of [{ target: 'west-3' }, { release: 'r19' }]) {
    yield { action: 'status', reply: { ...reply, ...change }, usable: true }
  }
}

type Observation = { exit: number; stdout: string; stderr: string; calls: unknown[] }

function check({ action, reply, usable }: Case, actual: Observation) {
  assert.deepEqual(actual.calls, [{ action, id }])
  assert.equal(actual.exit, usable ? 0 : 1)
  const lines = actual.stdout.trimEnd().split('\n')
  assert.equal(lines.shift(), 'Request: ' + id)
  if (!usable) {
    assert.deepEqual(lines, [])
    assert.match(actual.stderr, /Outcome unknown.*\.\/factory status.*Do not resubmit/)
    assert.doesNotMatch(actual.stderr, /Pipeline state:|case-43/)
    return
  }
  assert.equal(actual.stderr, '')
  const { state, mode, target, release, resources, monthlyUsd, result } = reply
  const advice = lines.pop()
  assert.deepEqual(lines, [
    mode === 'live' ? 'Live pipeline report' : 'SIMULATION — no live deployment verified.',
    'Target: ' + target + ' | Release: ' + release,
    'Pipeline state: ' + state,
    'Resources: ' + (resources === null ? 'unknown' : resources.length ? resources.join(', ') : 'none reported'),
    'Estimated monthly cost: ' + (monthlyUsd === null ? 'unknown' : 'USD ' + monthlyUsd),
    ...result === 'existing' ? ['Already submitted. Nothing new started.'] : []
  ])
  assert.ok(advice)
  assert.ok(advice.startsWith('Next: ') && advice.includes(states[state]), advice)
  if (state !== 'pending') assert.doesNotMatch(advice, /\.\/factory deploy/)
}

const executable = resolve(process.argv[2] ?? './factory')
const home = await mkdtemp(join(tmpdir(), 'replies-'))
const socket = join(home, 'pipe')
let calls: unknown[] = []
let current: Reply
const server = createServer(connection => {
  const received = calls
  const reply = current
  let request = ''
  connection.setTimeout(5000, () => connection.destroy())
  connection.on('error', () => connection.destroy())
  connection.setEncoding('utf8')
  connection.on('data', part => {
    request += part
    if (!request.endsWith('\n')) return
    try {
      received.push(JSON.parse(request))
    } catch {
      received.push('invalid')
    }
    connection.end(JSON.stringify(reply))
  })
})

let failed = 0
let total = 0
try {
  server.listen(socket)
  await once(server, 'listening')
  for (const example of examples()) {
    calls = []
    current = example.reply
    const actual = await new Promise<Observation>((done, fail) => {
      execFile(executable, [example.action], {
        cwd: home, timeout: 8000,
        env: { HOME: home, PATH: process.env.PATH, TMPDIR: home,
          FACTORY_REQUEST_ID: id, FACTORY_PIPELINE_SOCKET: socket }
      }, (error, stdout, stderr) => {
        if (error && typeof error.code !== 'number') return fail(error)
        done({ exit: Number(error?.code ?? 0), stdout, stderr, calls })
      })
    })
    total++
    console.log(JSON.stringify({ total, example, actual }))
    try {
      check(example, actual)
      if (total === 1) {
        const swapped = actual.stdout.replace('east-2 | Release: r18', 'r18 | Release: east-2')
        assert.throws(() => check(example, { ...actual, stdout: swapped }), assert.AssertionError)
        const truncated = actual.stdout.replace(/Next: .*/, 'Next: Not submitted.')
        assert.throws(() => check(example, { ...actual, stdout: truncated }), assert.AssertionError)
      }
    } catch (error) {
      if (!(error instanceof assert.AssertionError)) throw error
      failed++
      console.error('Mismatch', total, error.message)
    }
  }
} finally {
  server.close()
  await rm(home, { recursive: true, force: true })
}
console.log({ total, failed })
process.exitCode = failed ? 1 : 0
