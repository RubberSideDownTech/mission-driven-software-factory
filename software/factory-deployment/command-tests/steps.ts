import { After, Before, Given, Then, When, setWorldConstructor } from '@cucumber/cucumber'
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { once } from 'node:events'
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { expectedProbes, installTools } from './tools.ts'
import { Pipeline, id } from './pipeline.ts'

const root = resolve(import.meta.dirname, '../../..')

class Trial extends Pipeline {
  home = ''
  checkout = ''
  output = ''
  code = -1
  tools = ''
  runtime = ''
  fixture = ''
  overrideSocket = ''
  devcontainer = false

  get path() { return join(this.home, 'pipeline.sock') }

  async fresh(name: string) {
    this.checkout = join(this.home, name)
    const component = 'software/factory-deployment'
    await mkdir(join(this.checkout, component), { recursive: true })
    for (const file of ['factory', `${component}/cli.ts`, `${component}/report.ts`, `${component}/doctor.ts`, `${component}/usage.txt`]) {
      await copyFile(join(root, file), join(this.checkout, file))
    }
  }
}

setWorldConstructor(Trial)
Before(async function(this: Trial) {
  this.home = await mkdtemp(join(tmpdir(), 'deploy-'))
  this.server.listen(this.path)
  await once(this.server, 'listening')
})
After(async function(this: Trial) {
  this.server.close()
  if (this.home) await rm(this.home, { recursive: true, force: true })
})

Given('a fresh checkout without Pi, a model or credentials', async function(this: Trial) {
  await this.fresh('first')
})
Given('the pipeline has authorized the selected deployment', function(this: Trial) { this.authorized = true })
Given('the pipeline has not authorized the selected deployment', function(this: Trial) { this.authorized = false })
Given('the reply will be lost after acceptance', function(this: Trial) { this.drop = true })
Given('the simulated pipeline recorded {string} with resource vm-test and unknown cost', function(this: Trial, state: string) {
  this.state = state
  this.resources = ['vm-test']
})
Given(/^the pipeline returns (.+)$/, function(this: Trial, fault: string) { this.fault = fault })

When(/^I run "\.\/factory (.+)"( without setup| in a different fresh checkout)?$/, async function(this: Trial, args: string, variant: string) {
  if (variant === ' in a different fresh checkout') await this.fresh('second')
  const env: NodeJS.ProcessEnv = { PATH: process.env.PATH, HOME: this.home, TMPDIR: this.home }
  if (this.tools) {
    env.PATH = this.tools
    env.RUNTIME = this.runtime
    env.FIXTURE = this.fixture
  }
  if (this.devcontainer) env.REMOTE_CONTAINERS = 'true'
  if (variant !== ' without setup') {
    env.FACTORY_PIPELINE_SOCKET = this.overrideSocket || this.path
    env.FACTORY_REQUEST_ID = id
  }
  await new Promise<void>((done, fail) => {
    execFile('./factory', args.split(' '), { cwd: this.checkout, env, timeout: 8000 }, (error, stdout, stderr) => {
      if (error && typeof error.code !== 'number') return fail(error)
      this.code = error ? Number(error.code) : 0
      this.output = stdout + stderr
      done()
    })
  })
  assert.doesNotMatch(this.output, /PRIVATE-ERROR|user@example.invalid|private.example.invalid/)
})

Then('help explains submission, status, settings, possible charges and exit codes', function(this: Trial) {
  assert.equal(this.code, 0)
  for (const text of ['./factory deploy', './factory status', 'without submitting', 'FACTORY_PIPELINE_SOCKET', 'FACTORY_REQUEST_ID', 'charges', 'Exit 0', 'Exit 1', 'Exit 2']) assert.ok(this.output.includes(text), text)
})
Then('the pipeline has received no requests', function(this: Trial) { assert.deepEqual(this.calls, []) })
Then('the simulation reports {string} for request test-17 on lab-west release F1', function(this: Trial, state: string) {
  assert.equal(this.code, 0, this.output)
  assert.match(this.output, /Request: test-17/)
  assert.match(this.output, /SIMULATION — no live deployment verified/)
  assert.match(this.output, /Target: lab-west \| Release: F1/)
  assert.ok(this.output.includes(`Pipeline state: ${state}`))
  assert.doesNotMatch(this.output, /\bready\b|Live pipeline report/i)
})
Then('I am directed to follow progress without resubmitting or assuming verification', function(this: Trial) {
  assert.match(this.output, /Not verified.*\.\/factory status/)
  assert.doesNotMatch(this.output, /Nothing new started|\.\/factory deploy/)
})
Then('the pipeline received one submission', function(this: Trial) {
  assert.deepEqual(this.calls, [{ action: 'deploy', id }])
})
Then('I see that nothing new started', function(this: Trial) { assert.match(this.output, /Nothing new started/) })
Then('exactly one installation was requested from the simulated provider', function(this: Trial) { assert.equal(this.starts, 1) })
Then('I am directed to check authorization', function(this: Trial) { assert.match(this.output, /Check operator authorization/) })
Then('the pipeline received only {string} and did not request any installation', function(this: Trial, action: string) {
  assert.deepEqual(this.calls, [{ action, id }])
  assert.equal(this.starts, 0)
})
Then('the outcome is uncertain and I am directed to check status for test-17', function(this: Trial) {
  assert.equal(this.code, 1, this.output)
  assert.match(this.output, /Request: test-17/)
  assert.match(this.output, /unknown.*\.\/factory status/)
  assert.doesNotMatch(this.output, /PRIVATE-ERROR|Pipeline state:/)
})
Then('the only pipeline calls were deploy followed by status', function(this: Trial) {
  assert.deepEqual(this.calls, [{ action: 'deploy', id }, { action: 'status', id }])
})
Then('I see vm-test, unknown cost and advice to {string}', function(this: Trial, action: string) {
  assert.match(this.output, /Resources: vm-test/)
  assert.match(this.output, /Estimated monthly cost: unknown/)
  assert.ok(this.output.split('\n').some(line => line.startsWith('Next: ') && line.includes(action)))
})
Then('the invocation is invalid', function(this: Trial) {
  assert.equal(this.code, 2)
  assert.match(this.output, /Invalid invocation.*--help/)
})
Then('I see that pipeline setup is missing', function(this: Trial) {
  assert.equal(this.code, 1)
  assert.match(this.output, /pipeline setup.*FACTORY_PIPELINE_SOCKET.*FACTORY_REQUEST_ID/)
})

Given('the simulated pipeline estimates {int} USD per month for the pending request', function(this: Trial, amount: number) {
  this.monthlyUsd = amount
})
Then('I see an estimate of {int} USD per month and no submission yet', function(this: Trial, amount: number) {
  assert.ok(this.output.includes(`Estimated monthly cost: USD ${amount}`))
  assert.match(this.output, /Not submitted/)
})

Given('synthetic operator tools with passing results', async function(this: Trial) {
  this.tools = await installTools(this.home)
  const bun = process.env.PATH?.split(':').map(dir => join(dir, 'bun')).find(file => existsSync(file))
  assert.ok(bun)
  this.runtime = resolve(bun)
  await writeFile(join(this.tools, 'bun'), '#!/bin/sh\nexec "$RUNTIME" "$@"\n', { mode: 0o700 })
})
Given('the operator tools report {string}', function(this: Trial, fixture: string) { this.fixture = fixture })
Given('the repository devcontainer identifies itself', function(this: Trial) { this.devcontainer = true })
Given('the pipeline path points to a regular file', function(this: Trial) { this.overrideSocket = join(this.checkout, 'factory') })
Given('the runtime is missing', async function(this: Trial) { await rm(join(this.tools, 'bun')) })
Given('only the runtime is on PATH', async function(this: Trial) {
  for (const name of ['gcloud', 'tailscale']) await rm(join(this.tools, name))
})
Then('help explains one check, its limits and exit codes', function(this: Trial) {
  assert.equal(this.code, 0)
  assert.doesNotMatch(this.output, /--cloud/)
  for (const hint of ['./factory doctor', 'GCP', 'Tailscale', 'UNKNOWN', 'read-only', 'operator terminal', 'compute/zone', 'Exit 0', '3:', '1:', '2:']) {
    assert.ok(this.output.includes(hint), hint)
  }
})
Then('neither operator tool was invoked', function(this: Trial) {
  assert.equal(existsSync(join(this.home, 'probes')), false)
})
Then('only the expected read-only probes were made', async function(this: Trial) {
  const calls = await readFile(join(this.home, 'probes'), 'utf8')
  assert.deepEqual(calls.trim().split('\n'), expectedProbes)
})
Then('I see both missing settings and how to obtain them', function(this: Trial) {
  assert.equal(this.code, 3, this.output)
  assert.match(this.output, /Setup needs attention: 2 missing/)
  assert.match(this.output, /MISSING +Request ID: Obtain FACTORY_REQUEST_ID/)
  assert.match(this.output, /MISSING +Pipeline socket: Set FACTORY_PIPELINE_SOCKET/)
})
Then('local settings pass without claiming the service is reachable', function(this: Trial) {
  for (const name of ['Bun', 'Request ID', 'Pipeline socket']) assert.match(this.output, new RegExp(`PASS +${name}:`))
  assert.match(this.output, /Not checked: pipeline reachability/)
})
Then('I see a missing socket and how to fix it', function(this: Trial) {
  assert.equal(this.code, 3)
  assert.match(this.output, /MISSING +Pipeline socket: Set FACTORY_PIPELINE_SOCKET/)
})
Then('operator checks pass for sample-lab in us-central1-a', function(this: Trial) {
  for (const name of ['Account:', 'project: sample-lab', 'compute/zone: us-central1-a', 'Billing:', 'Compute Engine API:', 'Zone availability:', 'Tailscale:']) {
    assert.match(this.output, new RegExp(`PASS +${name}`))
  }
})
Then('the report identifies unchecked deployment conditions', function(this: Trial) {
  assert.match(this.output, /Not checked: .*permissions, quota, actual cost, private access or deployment success/)
})
Then('I see {string} for {string} with guidance containing {string} and exit {int}', function(this: Trial, result: string, check: string, fix: string, code: number) {
  assert.equal(this.code, code, this.output)
  assert.doesNotMatch(this.output, /All prerequisite checks passed/)
  assert.match(this.output, code === 1 ? /Checks incomplete/ : /Setup needs attention/)
  assert.match(this.output, new RegExp(`${result} +${check}: .*${fix}`, 'i'))
})

Then('I see how to install Bun', function(this: Trial) {
  assert.equal(this.code, 1)
  assert.match(this.output, /MISSING +Bun runtime.*Install Bun/)
})

Then('all prerequisite checks pass without granting authorization', function(this: Trial) {
  assert.equal(this.code, 0, this.output)
  assert.match(this.output, /All prerequisite checks passed. This is not deployment authorization/)
})
Then('I am directed to run the single doctor command', function(this: Trial) {
  assert.match(this.output, /Run \.\/factory doctor without options/)
})
