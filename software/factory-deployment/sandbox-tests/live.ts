import { Given, Then, When } from '@cucumber/cucumber'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { isAbsolute, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '../../..')
const project = process.env.FACTORY_PROJECT
const zone = process.env.FACTORY_ZONE
const expires = process.env.FACTORY_EXPIRES
const timeout = 150_000

function authorize(phase: 'running' | 'expired' | 'guest') {
  assert.ok(process.env.FACTORY_LIVE_CHECK === phase, 'Select the authorized live check explicitly.')
  assert.ok(project && project === process.env.CLOUDSDK_CORE_PROJECT && zone && process.env.FACTORY_NETWORK)
  assert.ok(expires && Number.isFinite(Date.parse(expires)), 'Supply the original deletion deadline.')
  const remaining = Date.parse(expires) - Date.now()
  assert.ok(phase === 'expired' ? remaining <= 0 : remaining > 60_000, 'Wrong phase for this deadline.')
}

function inventory(kind: 'instances' | 'disks') {
  const fields = kind === 'instances' ?
    'id,name,zone,status,scheduling.terminationTime,scheduling.instanceTerminationAction,disks[].autoDelete' :
    'id,name,zone'
  const result = spawnSync('gcloud', ['compute', kind, 'list', '--project=' + project,
    '--format=json(' + fields + ')', '--quiet'], { cwd: root, encoding: 'utf8', timeout: 60_000 })
  assert.ok(result.status === 0 && !result.stderr.trim(), 'Incomplete provider inventory: ' + kind)
  const rows = JSON.parse(result.stdout)
  assert.ok(Array.isArray(rows))
  return rows
}

function running() {
  const vms = inventory('instances')
  const disks = inventory('disks')
  assert.ok(vms.length === 1 && disks.length === 1, 'Expected one VM and one disk.')
  const vm = vms[0]
  const disk = disks[0]
  for (const resource of [vm, disk]) {
    assert.ok(resource.id && resource.name === 'factory-roam' &&
      resource.zone === 'https://www.googleapis.com/compute/v1/projects/' + project + '/zones/' + zone)
  }
  assert.ok(vm.status === 'RUNNING' && vm.disks.length === 1 && vm.disks[0].autoDelete === true)
  assert.ok(vm.scheduling.instanceTerminationAction === 'DELETE' &&
    Date.parse(vm.scheduling.terminationTime) === Date.parse(expires!))
  return { vm: vm.id, disk: disk.id }
}

function status(deadline: string) {
  const result = spawnSync('./factory', ['status'], { cwd: root, encoding: 'utf8', timeout: 120_000,
    env: { ...process.env, FACTORY_EXPIRES: deadline } })
  return { code: result.status, output: result.stdout + result.stderr }
}

Given('the running trial has an authorized private inspection route', { timeout }, function () {
  authorize('guest')
  const config = process.env.FACTORY_SSH_CONFIG
  assert.ok(config && isAbsolute(config), 'Supply the approved SSH configuration outside the checkout.')
  this.config = config
  this.original = running()
})
When('I inspect the enabled service on that same VM as the Roam account', { timeout }, function () {
  const id = this.original.vm
  assert.ok(typeof id === 'string' && /^[0-9]+$/.test(id), 'Expected a numeric Compute Engine instance ID.')
  const input = ['guest.sh', 'inspect-roam.sh']
    .map(file => readFileSync(resolve(import.meta.dirname, file), 'utf8')).join('\n')
  const result = spawnSync('ssh', ['-F', this.config, '-T', '-a', '-oBatchMode=yes',
    '-oStrictHostKeyChecking=yes', '-oClearAllForwardings=yes', '-oConnectTimeout=15',
    'factory-roam', 'sudo', '-n', '-H', '-u', 'factory-roam', '/bin/bash', '-s', '--', id],
  { input, encoding: 'utf8', timeout: 60_000 })
  const stages = new Map([
    [21, 'guest identity'], [22, 'systemd unit'], [23, 'process owner'], [24, 'Roam status'],
    [25, 'TCP listeners'], [26, 'loopback HTTP'], [255, 'SSH transport or login']
  ])
  const stage = stages.get(result.status ?? -1) ?? 'connection, command or timeout'
  assert.ok(result.status === 0, 'Private inspection failed: ' + stage)
  this.observed = result.stdout.trim()
})
Then('Roam 1.11.0 runs without root or workers and responds with HTTP 200 only on loopback', function () {
  assert.ok(this.observed === 'Roam 1.11.0 non-root; no workers; loopback only; HTTP 200')
})

Given('Google reports the one running trial VM and its disk with the agreed automatic deletion', { timeout }, function () {
  authorize('running')
  this.original = running()
})
Given('the original deadline has passed and Google reports no VMs or disks', { timeout }, function () {
  authorize('expired')
  assert.ok(inventory('instances').length === 0 && inventory('disks').length === 0)
})
When('I check status with the agreed deadline', { timeout }, function () {
  this.result = status(expires!)
})
When('I check status expecting deletion one minute earlier', { timeout }, function () {
  this.result = status(new Date(Date.parse(expires!) - 60_000).toISOString().replace('.000Z', 'Z'))
})
Then('status matches the infrastructure but does not claim Roam is ready', function () {
  assert.equal(this.result.code, 0)
  assert.ok(this.result.output.includes('MATCH: running VM') && this.result.output.includes('NOT VERIFIED: Roam startup'))
})
Then('status rejects the deletion deadline', function () {
  assert.equal(this.result.code, 3)
  assert.ok(this.result.output.includes('Mismatch: deletion deadline.'))
})
Then('Google still reports the same VM, disk and automatic deletion', { timeout }, function () {
  const current = running()
  assert.ok(current.vm === this.original.vm && current.disk === this.original.disk)
})
Then('status reports no surviving VM or disk and leaves billing unresolved', function () {
  assert.equal(this.result.code, 3)
  assert.ok(this.result.output.includes('Expired; no VMs or disks remain. Check other resources and final billing.'))
})
