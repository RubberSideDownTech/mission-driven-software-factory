import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createArgs, diskGB, drift, effectiveIngress, inWindow, instanceId, link, machine, network,
  record, release, resources, subnet, target, vm, type Resource, type Target } from './trial.ts'

const script = join(import.meta.dirname, 'startup.sh')
const reconcile = 'Run ./factory status with the same settings. Reconcile before any new attempt.'
const charges = 'Costs unknown. Resources may still incur charges. Check billing separately.'

class MissingAccount extends Error {}
class IncompleteCheck extends Error {}

function run(args: string[]): string {
  const result = spawnSync('gcloud', [...args, '--quiet'], {
    encoding: 'utf8', timeout: 60_000, killSignal: 'SIGKILL',
    stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 4 * 1024 * 1024,
    env: { ...process.env, CLOUDSDK_CORE_DISABLE_USAGE_REPORTING: 'true',
      CLOUDSDK_COMPONENT_MANAGER_DISABLE_UPDATE_CHECK: 'true' }
  })
  if (result.error) throw result.error
  if (result.status !== 0 && result.stderr.includes('do not currently have an active account selected'))
    throw new MissingAccount()
  if (result.status !== 0 || /^ERROR:/m.test(result.stderr)) throw new Error()
  const create = args[0] === 'compute' && args[1] === 'instances' && args[2] === 'create'
  const warnings = result.stderr.split('\n').filter(line => line.startsWith('WARNING:'))
  if (!create && warnings.some(line => !line.startsWith('WARNING: This command is using service account impersonation.')))
    throw new Error()
  if (create && warnings.length) console.log('Provider warning during create. Confirm the observed resources.')
  return result.stdout.trim()
}

function compute(t: Target, ...args: string[]): unknown {
  return JSON.parse(run(['compute', ...args, '--project=' + t.project, '--format=json']))
}

function check<T>(subject: string, read: () => T): T {
  try {
    return read()
  } catch (error) {
    if (error instanceof MissingAccount) throw error
    throw new IncompleteCheck(subject)
  }
}

function inventory(t: Target) {
  const instances = check('VM inventory', () => resources(compute(t, 'instances', 'list')))
  const disks = check('disk inventory', () => resources(compute(t, 'disks', 'list')))
  console.log(`VMs: ${instances.length}, disks: ${disks.length}.`)
  return { instances, disks }
}

function infrastructure(t: Target) {
  const zone = check('zone ' + t.zone, () => compute(t, 'zones', 'describe', t.zone))
  if (!record(zone) || zone.selfLink !== link(t, 'zones/' + t.zone) || zone.status !== 'UP')
    return 'Zone not confirmed UP. Check target and availability.'
  const net = check('subnet ' + t.network + ' in ' + t.region, () =>
    compute(t, 'networks', 'subnets', 'describe', t.network, '--region=' + t.region))
  if (!record(net) || net.network !== network(t) || net.selfLink !== subnet(t) || net.stackType !== 'IPV4_ONLY')
    return 'Check the dedicated VPC and same-named IPv4 subnet in ' + t.region + '.'
  const safe = check('effective firewall rules for ' + t.network, () =>
    effectiveIngress(t, compute(t, 'network-firewall-policies', 'get-effective-firewalls',
      '--network=' + t.network, '--region=' + t.region)))
  if (!safe)
    return 'Unsafe or unknown ingress. Require an explicit VPC deny-all and no higher-level policies.'
}

function assess(t: Target, instance: Resource, disk: Resource) {
  const failures = drift(t, instance, disk, readFileSync(script, 'utf8'))
  if (failures.length) return blocked('Mismatch: ' + failures.join(', ') + '. Inspect the resources; do not redeploy.')
  const safe = check('effective firewall rules for ' + vm, () =>
    effectiveIngress(t, compute(t, 'instances', 'network-interfaces', 'get-effective-firewalls', vm, '--zone=' + t.zone)))
  if (!safe) return blocked('Effective firewall not verified. Review network policies.')
  if (Date.parse(t.expires) <= Date.now()) return blocked('Expired. Reconcile remaining resources now.')
  console.log('MATCH: running VM, boot disk, startup configuration, network and deletion schedule.')
  console.log('NOT VERIFIED: Roam startup or private access. Verify the service privately before enrollment.')
  return 0
}

function blocked(detail: string) {
  console.error('BLOCKED: ' + detail)
  return 3
}

function status(t: Target, originalId?: string) {
  const { instances, disks } = inventory(t)
  if (Date.parse(t.expires) <= Date.now()) {
    if (!instances.length && !disks.length)
      return blocked('Expired; no VMs or disks remain. Check other resources and final billing.')
    return blocked('Expired; resources remain. Reconcile and clean up now.')
  }
  if (!instances.length && !disks.length)
    return blocked('No VM or disk observed. Check for pending operations before deploying.')
  if (instances.length !== 1 || disks.length !== 1)
    return blocked('Unexpected inventory. Inspect for missing or leftover resources.')
  if (originalId && instances[0].id !== originalId)
    return blocked('Original instance ID not confirmed. Do not connect or redeploy. Reconcile the trial.')
  return assess(t, instances[0], disks[0])
}

function firstAttempt(t: Target, deploy: boolean) {
  const { instances, disks } = inventory(t)
  if (instances.length || disks.length) {
    const existing = instances.length === 1 && disks.length === 1 &&
      instances[0].name === vm && instances[0].zone === link(t, 'zones/' + t.zone) &&
      record(instances[0].labels) && instances[0].labels.factory === 'roam-trial' &&
      disks[0].selfLink === link(t, 'zones/' + t.zone + '/disks/' + vm)
    return blocked((existing ? 'Existing trial.' : 'Unexpected inventory.') + ' Nothing changed. ' + reconcile)
  }
  const problem = infrastructure(t)
  if (problem) return blocked(problem)
  if (!inWindow(t, Date.now())) return blocked('Use the approved deadline 5–45 minutes ahead. Never extend a trial.')
  if (!deploy) {
    console.log('PASS: initial inventory, zone, subnet, effective network rules and time window.')
    console.log('Not checked: spending limits, egress, permissions to create, quota, guest startup or private access.')
    console.log('NOT CHECKED: Tailscale. Before enrollment the operator must review effective access.')
    console.log('Test owner sign-in and denial to an unauthorized device separately. See ./factory doctor --help.')
    return 0
  }

  console.log('Requesting one paid VM and boot disk. Scheduled deletion does not guarantee cleanup.')
  let originalId: string
  try {
    const created = resources(compute(t, ...createArgs(t, script)))
    const id = instanceId(created[0]?.id)
    if (!id || created.length !== 1 || created[0].name !== vm ||
      created[0].zone !== link(t, 'zones/' + t.zone)) throw new Error()
    originalId = id
  } catch {
    console.error('Create outcome unknown. Do not resubmit. ' + reconcile)
    return 1
  }
  console.log('Create acknowledged. ' + reconcile)
  const result = status(t, originalId)
  if (result === 0) {
    console.log('Original instance ID: ' + originalId)
    console.log('Keep this ID privately for connection setup. Later inventory cannot prove the original identity.')
  }
  return result
}

function projectMismatch(t: Target) {
  return run(['config', 'get', 'project']) !== t.project
}

const wrongProject = 'Active gcloud project differs or is unset. Confirm the approved target before setting CLOUDSDK_CORE_PROJECT to match FACTORY_PROJECT.'

function stillOriginal(t: Target, id: string) {
  const current = check('VM identity', () => compute(t, 'instances', 'describe', vm, '--zone=' + t.zone))
  return record(current) && current.id === id && current.status === 'RUNNING' &&
    current.zone === link(t, 'zones/' + t.zone) && current.name === vm && Date.parse(t.expires) > Date.now()
}

async function inspectHost(t: Target, id: string) {
  const iap = await import('./iap.ts').catch(() => {
    throw new IncompleteCheck('SSH dependency; see ./factory connect --help')
  })
  const pin = check('guest attributes', () => iap.hostKey(compute(t, 'instances', 'get-guest-attributes', vm,
    '--zone=' + t.zone, '--query-path=hostkeys/')))
  if (!pin) return blocked('Missing or ambiguous SSH host key. Check guest startup and hostkeys/ attributes.')
  const changed = 'Original instance ID not confirmed on a running, unexpired VM. ' + reconcile
  if (!stillOriginal(t, id)) return blocked(changed)
  const result = await iap.checkHost(t, pin)
  if (Date.parse(t.expires) <= Date.now()) return blocked('Expired. ' + reconcile)
  if (result === 'unknown') throw new IncompleteCheck('IAP SSH handshake; check tunnel access and SSH startup')
  if (result === 'mismatch') return blocked('SSH host key mismatch. Do not log in. ' + reconcile)
  if (!stillOriginal(t, id)) return blocked(changed)
  console.log('IAP: SSH host key matched the guest attribute. No login attempted.')
  return blocked('Guest login, Roam verification and enrollment are not available. See ./factory connect --help.')
}

async function connect(t: Target) {
  const remaining = Date.parse(t.expires) - Date.now()
  if (remaining <= 0) return blocked('Expired. ' + reconcile)
  if (remaining > 45 * 60_000) return blocked('Check the original deadline. Never extend a trial.')
  if (!process.stdin.isTTY || !process.stderr.isTTY)
    return blocked('Use a private terminal for the original instance ID. See ./factory connect --help.')

  const seconds = Math.min(60, Math.ceil(remaining / 1000))
  const prompt = spawnSync('/bin/bash', ['--noprofile', '--norc', '-c',
    'if IFS= read -r -s -t "$1" -p "Original instance ID (hidden): " id; then printf %s "$id"; fi',
    'read-id', String(seconds)
  ], { env: { LC_ALL: 'C' }, stdio: ['inherit', 'pipe', 'inherit'], encoding: 'utf8', timeout: (seconds + 2) * 1000 })
  console.error()
  if (Date.parse(t.expires) <= Date.now()) return blocked('Expired. ' + reconcile)
  if (prompt.error || prompt.status !== 0) {
    console.error('UNKNOWN: Cannot prompt for the original instance ID. Check /bin/bash and the terminal.')
    return 1
  }
  const id = instanceId(prompt.stdout)
  if (!id) return blocked('Enter the original instance ID recorded at deployment. If missing, reconcile; do not guess.')
  if (projectMismatch(t)) return blocked(wrongProject)

  const result = status(t, id)
  if (result !== 0) return result
  return inspectHost(t, id)
}

async function main(args: string[]) {
  const [action] = args
  if (args.length !== 1 || !['doctor', 'deploy', 'connect', 'status'].includes(action)) {
    console.error('Invalid invocation. See ./factory --help.')
    return 2
  }
  const t = target(process.env)
  if ('problem' in t) return blocked(t.problem + ' See ./factory doctor --help.')
  console.log(`Target: ${t.project} / ${t.zone} / ${t.network} / ${vm}. ${machine}, ${diskGB} GB, Roam ${release}.`)
  console.log('Expected delete time: ' + t.expires + '. ' + charges)
  try {
    if (action === 'connect') return await connect(t)
    if (projectMismatch(t)) return blocked(wrongProject)
    return action === 'status' ? status(t) : firstAttempt(t, action === 'deploy')
  } catch (error) {
    if (error instanceof MissingAccount) {
      console.error('UNKNOWN: no active gcloud account. Ask the operator for scoped sandbox access. Do not sign in here.')
      return 1
    }
    if (error instanceof IncompleteCheck) {
      console.error('UNKNOWN: incomplete check for ' + error.message + '. Verify the target and read access. ' + reconcile)
      return 1
    }
    console.error('UNKNOWN: incomplete checks. Check gcloud installation, access and configuration. ' + reconcile)
    return 1
  }
}

process.exitCode = await main(process.argv.slice(2))
