import { After, Before, Given, Then, When, setWorldConstructor } from '@cucumber/cucumber'
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { once } from 'node:events'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

class Trial {
  home = mkdtempSync(join(tmpdir(), 'trial-'))
  fault = ''
  expires = deadline(25)
  output = ''
  code: number | null = null
  previous = 0
  priorCalls = 0

  calls(): string[][] {
    const path = join(this.home, 'calls')
    return existsSync(path) ? readFileSync(path, 'utf8').trim().split('\n').map(s => JSON.parse(s)) : []
  }

  writes() {
    return this.calls().filter(args => !['get', 'list', 'describe', 'get-effective-firewalls',
      'get-guest-attributes', 'start-iap-tunnel'].some(op => args.includes(op)))
  }

  checkout(fresh: boolean, bare: boolean) {
    this.previous = this.writes().length
    this.priorCalls = this.calls().length
    const cwd = join(this.home, fresh ? 'second' : 'first')
    const component = 'software/factory-deployment'
    mkdirSync(join(cwd, component), { recursive: true })
    const root = resolve(import.meta.dirname, '../../..')
    copyFileSync(join(root, 'factory'), join(cwd, 'factory'))
    for (const file of ['cli.ts', 'trial.ts', 'iap.ts', 'usage.txt', 'startup.sh'])
      copyFileSync(join(root, component, file), join(cwd, component, file))
    if (this.fault === 'a missing prompt helper') {
      const cli = join(cwd, component, 'cli.ts')
      const code = readFileSync(cli, 'utf8')
      const altered = code.replace("spawnSync('/bin/bash'", "spawnSync('/missing/bin/bash'")
      assert.notEqual(altered, code)
      writeFileSync(cli, altered)
    }
    const env: NodeJS.ProcessEnv = {
      HOME: this.home, PATH: bare ? this.home : this.home + ':' + process.env.PATH,
      FACTORY_PIPELINE_SOCKET: '/not-a-pipeline', FACTORY_REQUEST_ID: 'old-17', FAULT: this.fault
    }
    if (!bare && this.fault !== 'only legacy pipeline settings') Object.assign(env, {
      FACTORY_PROJECT: 'synthetic-lab', FACTORY_ZONE: 'us-central1-a',
      FACTORY_NETWORK: 'private-lab', FACTORY_EXPIRES: this.expires
    })
    if (this.fault === 'an invalid zone') env.FACTORY_ZONE = 'PRIVATE PROVIDER DETAIL'
    if (this.fault === 'a default network') env.FACTORY_NETWORK = 'default'
    if (this.fault === 'a malformed deadline') env.FACTORY_EXPIRES = 'tomorrow'
    return { cwd, env, timeout: 10000 }
  }

  run(command: string, fresh = false, bare = false, input?: string) {
    const result = spawnSync('./factory', command.split(' '), { ...this.checkout(fresh, bare), input, encoding: 'utf8' })
    this.code = result.status
    this.output = result.stdout + result.stderr
    assert.doesNotMatch(this.output, /PRIVATE PROVIDER DETAIL/)
    if (command === 'status') assert.equal(this.writes().length, this.previous)
  }
}

function deadline(minutes: number) {
  return new Date(Date.now() + minutes * 60_000).toISOString().split('.')[0] + 'Z'
}

setWorldConstructor(Trial)
Before(function(this: Trial) {
  const bin = join(this.home, 'gcloud')
  symlinkSync(resolve(import.meta.dirname, '../../node_modules'), join(this.home, 'node_modules'))
  symlinkSync(join(import.meta.dirname, 'tunnel.ts'), join(this.home, 'tunnel.ts'))
  writeFileSync(bin, `#!/bin/sh
if [ "$2" = start-iap-tunnel ] || [ "$3" = get-guest-attributes ]; then exec node "$HOME/tunnel.ts" "$@"; fi
exec bun --no-env-file --no-install "$HOME/provider.ts" "$@"
`, { mode: 0o700 })
  symlinkSync(join(import.meta.dirname, 'provider.ts'), join(this.home, 'provider.ts'))
})
After(function(this: Trial) { rmSync(this.home, { recursive: true, force: true }) })

Given('an acknowledged matching creation', function(this: Trial) {
  this.run('deploy')
  assert.equal(this.code, 0, this.output)
})
Given('only four seconds remain', function(this: Trial) { this.expires = deadline(4 / 60) })
Given('the trial has expired', function(this: Trial) { this.expires = deadline(-10) })
Given(/^(only legacy .*|conflicting projects|a .*|an (?!acknowledged).*|no explicit ingress denial|omitted effective rules|public SSH|unreadable network policies|partial inventory|no active account|access denied|the VM has stopped|stop instead of delete|another network interface|effective public SSH|denied inspection|empty inventory)$/, function(this: Trial, fault: string) {
  this.fault = fault
  if (fault === 'a deadline two hours away') this.expires = deadline(120)
})
When('I ask doctor for help without Bun or a target', function(this: Trial) { this.run('doctor --help', false, true) })
When('I ask for help without Bun or a target', function(this: Trial) { this.run('--help', false, true) })
When(/^I run "\.\/factory (.+)"( from a fresh checkout)?$/, function(this: Trial, args: string, fresh: string) {
  this.run(args, !!fresh)
})
Then('I see the commands, settings, costs and limits without any provider calls', function(this: Trial) {
  assert.equal(this.code, 0)
  for (const term of ['doctor', 'deploy', 'status', 'PROJECT', 'CLOUDSDK_CORE_PROJECT="$FACTORY_PROJECT"', 'ZONE', 'NETWORK', 'EXPIRES', 'paid', 'Exit 3', 'NOT verified'])
    assert.ok(this.output.includes(term))
  assert.equal(this.calls().length, 0)
})
Then('I can find the operator safeguards and private access guidance in the CLI', function(this: Trial) {
  for (const term of ['one writer', 'one hour', 'independent cleanup', 'egress', '35.235.240.0/20', 'Tailscale Serve', 'Funnel'])
    assert.ok(this.output.includes(term), term)
  assert.doesNotMatch(this.output, /commands\.md/)
})
Then('I see {string} and the offline help command without any provider calls', function(this: Trial, action: string) {
  assert.ok(this.output.includes(action) && this.output.includes('./factory doctor --help'), this.output)
  assert.equal(this.calls().length, 0)
})
Then('I see the private access checks left to the operator', function(this: Trial) {
  for (const term of ['NOT CHECKED: Tailscale', 'operator', 'unauthorized device', './factory doctor --help'])
    assert.ok(this.output.includes(term), term)
})
Then('the check passes without changing anything', function(this: Trial) {
  assert.equal(this.code, 0, this.output)
  assert.match(this.output, /PASS: initial inventory/)
  assert.equal(this.writes().length, 0)
})
Then('exit {int} explains {string} without a write', function(this: Trial, code: number, reason: string) {
  assert.equal(this.code, code, this.output)
  assert.ok(this.output.includes(reason), this.output)
  assert.equal(this.writes().length, this.previous)
})
Then('the one create requests a bounded VM and a loopback Roam installation', function(this: Trial) {
  assert.equal(this.writes().length, 1, this.output)
  const [args] = this.writes()
  assert.deepEqual(args.slice(0, 4), ['compute', 'instances', 'create', 'factory-roam'])
  for (const option of ['--project=synthetic-lab', '--zone=us-central1-a', '--subnet=private-lab',
    '--no-service-account', '--no-scopes', '--machine-type=e2-medium', '--boot-disk-size=30GB',
    '--metadata=block-project-ssh-keys=TRUE,enable-guest-attributes=TRUE', '--labels=factory=roam-trial',
    '--boot-disk-auto-delete', '--instance-termination-action=DELETE', '--termination-time=' + this.expires])
    assert.ok(args.includes(option), option)
  assert.ok(!args.some(a => a.includes('accelerator')))
  const script = readFileSync(join(this.home, 'observed'), 'utf8')
  assert.match(script, /^apt-get install .*\blibatomic1\b/m)
  for (const term of ['@earendil-works/pi-roam@1.11.0', 'User=factory-roam', 'StateDirectory=factory-roam',
    'server --dir /var/lib/factory-roam/store --port 8799', 'systemctl enable --now factory-roam.service'])
    assert.ok(script.includes(term))
})
Then('I see matching infrastructure, costs unknown and access unverified', function(this: Trial) {
  assert.equal(this.code, 0, this.output)
  assert.match(this.output, /MATCH: running VM/)
  assert.match(this.output, /Costs unknown/)
  assert.match(this.output, /NOT VERIFIED: Roam startup or private access/)
})
Then('the observed inventory is {string}', function(this: Trial, expected: string) {
  assert.ok(this.output.includes(expected), this.output)
})
Then('only one create was ever sent', function(this: Trial) {
  assert.equal(this.writes().length, 1)
  assert.equal(this.writes()[0][2], 'create')
})
Then('the outcome is uncertain and I am told to check status, not resubmit', function(this: Trial) {
  assert.equal(this.code, 1)
  assert.match(this.output, /unknown.*Do not resubmit.*factory status/)
  assert.equal(this.writes().length, 1)
})

When('I ask {string} for offline help without Bun or a target', function(this: Trial, command: string) {
  this.run(command + ' --help', false, true)
})
Then('I see how to identify the VM and choose the tailnet during interactive sign-in', function(this: Trial) {
  const commands = this.output.split('\n').map(line => line.match(/^\s*\.\/factory (\w+)\s{2,}/)?.[1]).filter(Boolean)
  assert.deepEqual(commands, ['doctor', 'deploy', 'connect', 'status'])
  for (const term of ['original instance ID', 'interactive Tailscale sign-in', 'tag:factory-controller',
    'device approval', 'MagicDNS', 'Roam sign-in', 'remove the trial device', 'IAP', 'grants',
    'hidden prompt', 'unrecorded terminal', 'MATCH it exits 3', 'npm ci --ignore-scripts',
    'compute.instances.getGuestAttributes', 'iap.tunnelInstances.accessViaIAP', 'SSH host key'])
    assert.ok(this.output.includes(term), term)
})
Then('I see the exact numeric instance ID from creation without starting enrollment', function(this: Trial) {
  assert.match(this.output, /^Original instance ID: 9988776655443322111$/m)
  assert.doesNotMatch(readFileSync(join(this.home, 'observed'), 'utf8'), /tailscale/i)
  assert.equal(this.writes().length, 1)
})
Then(/^(?:status does not offer a newly discovered ID as the original|no original instance ID is offered)$/, function(this: Trial) {
  assert.doesNotMatch(this.output, /Original instance ID:|9988776655443322111|18446744073709551616/)
})
Then('deployment blocks connection because the instance ID changed', function(this: Trial) {
  assert.equal(this.code, 3, this.output)
  assert.match(this.output, /instance ID.*[Dd]o not connect/)
  assert.doesNotMatch(this.output, /MATCH:|Original instance ID:/)
})

When('I run connect in a fresh checkout and privately enter {string}', { timeout: 15000 }, async function(this: Trial, id: string) {
  const child = spawn('script', ['-qec', 'exec ./factory connect', '-E', 'always', '/dev/null'],
    this.checkout(true, false))
  let sent = false
  this.output = ''
  child.stdout.on('data', data => {
    this.output += data
    if (!sent && this.output.includes('Original instance ID (hidden):')) {
      sent = true
      child.stdin.write(id + '\n')
    }
  })
  child.stderr.on('data', data => { this.output += data })
  const [code] = await once(child, 'close')
  this.code = code
  assert.ok(sent, this.output)
  assert.ok(!existsSync(join(this.home, 'login')))
  const attempt = join(this.home, 'attempt')
  if (existsSync(attempt)) {
    const pid = Number(readFileSync(attempt, 'utf8'))
    assert.throws(() => process.kill(pid, 0), { code: 'ESRCH' })
  }
  assert.doesNotMatch(this.output, /AAAAC3NzaC1lZDI1NTE5|PRIVATE TUNNEL DETAIL/)
  assert.doesNotMatch(this.output, /PRIVATE PROVIDER DETAIL|998877665544332211[12]|18446744073709551616|0123456789/)
  assert.equal(this.writes().length, this.previous)
})

When('I start connect from a private terminal', function(this: Trial) {
  const result = spawnSync('script', ['-qec', 'exec ./factory connect', '/dev/null'],
    { ...this.checkout(true, false), encoding: 'utf8' })
  this.code = result.status
  this.output = result.stdout + result.stderr
})

When('I pipe the original ID to connect', function(this: Trial) {
  this.run('connect', true, false, '9988776655443322111\n')
  assert.doesNotMatch(this.output, /9988776655443322111/)
})

Then('connect has not contacted the provider', function(this: Trial) {
  assert.equal(this.calls().length, this.priorCalls)
})

Then('the original trial and IAP host match but login and private access remain unverified', function(this: Trial) {
  assert.equal(this.code, 3, this.output)
  assert.match(this.output, /MATCH: running VM/)
  assert.match(this.output, /NOT VERIFIED: Roam startup or private access/)
  assert.match(this.output, /IAP: SSH host key matched/)
  assert.match(this.output, /BLOCKED: .*login.*enrollment/)
})

Then('only the expected read checks and one IAP handshake were attempted', function(this: Trial) {
  const options = ['--project=synthetic-lab', '--format=json', '--quiet']
  const describe = ['compute', 'instances', 'describe', 'factory-roam', '--zone=us-central1-a', ...options]
  assert.deepEqual(this.calls().slice(this.priorCalls), [
    ['config', 'get', 'project', '--quiet'],
    ['compute', 'instances', 'list', ...options],
    ['compute', 'disks', 'list', ...options],
    ['compute', 'instances', 'network-interfaces', 'get-effective-firewalls', 'factory-roam',
      '--zone=us-central1-a', ...options],
    ['compute', 'instances', 'get-guest-attributes', 'factory-roam', '--zone=us-central1-a',
      '--query-path=hostkeys/', ...options],
    describe,
    ['compute', 'start-iap-tunnel', 'factory-roam', '22', '--listen-on-stdin',
      '--zone=us-central1-a', '--project=synthetic-lab', '--quiet'],
    describe
  ])
})

Then('no tunnel opened or host match was reported', function(this: Trial) {
  assert.ok(!this.calls().some(args => args.includes('start-iap-tunnel')))
  assert.doesNotMatch(this.output, /IAP: SSH host key matched|CONNECTED/)
})

Then('the single IAP attempt ended without reporting a host match', function(this: Trial) {
  assert.equal(this.calls().filter(args => args.includes('start-iap-tunnel')).length, 1)
  assert.doesNotMatch(this.output, /IAP: SSH host key matched|CONNECTED/)
})

Then('no matching trial or private access is reported', function(this: Trial) {
  assert.doesNotMatch(this.output, /MATCH:|CONNECTED|Original instance ID: /)
  assert.ok(!this.calls().some(args => args.includes('start-iap-tunnel') || args.includes('get-guest-attributes')))
})
