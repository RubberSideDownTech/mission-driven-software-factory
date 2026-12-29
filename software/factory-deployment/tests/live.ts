import { Given, Then, When } from '@cucumber/cucumber'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'

const root = resolve(import.meta.dirname, '../../..')
const project = process.env.FACTORY_PROJECT
const zone = process.env.FACTORY_ZONE
const expires = process.env.FACTORY_EXPIRES
const timeout = 150_000

function authorize(phase: 'running' | 'expired') {
  assert.ok(process.env.FACTORY_LIVE_CHECK === phase, 'Select the authorized live check explicitly.')
  assert.ok(project && project === process.env.CLOUDSDK_CORE_PROJECT && zone && process.env.FACTORY_NETWORK)
  assert.ok(expires && Number.isFinite(Date.parse(expires)), 'Supply the original deletion deadline.')
  const remaining = Date.parse(expires) - Date.now()
  assert.ok(phase === 'running' ? remaining > 60_000 : remaining <= 0, 'Wrong phase for this deadline.')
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
