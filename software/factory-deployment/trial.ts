export type Target = {
  project: string
  zone: string
  region: string
  network: string
  expires: string
}

export const vm = 'factory-roam'
export const release = '1.11.0'
export const machine = 'e2-medium'
export const diskGB = 30

export function target(env: NodeJS.ProcessEnv): Target | { problem: string } {
  const { FACTORY_PROJECT: project, FACTORY_ZONE: zone, FACTORY_NETWORK: network, FACTORY_EXPIRES: expires } = env
  if (!project || !/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(project))
    return { problem: 'Set FACTORY_PROJECT to the approved Project ID from Google Cloud Console, not its display name.' }
  if (!zone || !/^[a-z]+-[a-z]+[0-9]+-[a-z]$/.test(zone))
    return { problem: 'Set FACTORY_ZONE to an approved zone from Compute Engine > Zones, such as us-central1-a.' }
  if (!network || network === 'default' || !/^[a-z](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(network))
    return { problem: 'Set FACTORY_NETWORK to the dedicated non-default network from VPC networks. The subnet must have the same name.' }
  const time = Date.parse(expires ?? '')
  if (!expires || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(expires) ||
      !Number.isFinite(time) || new Date(time).toISOString() !== expires.replace('Z', '.000Z'))
    return { problem: 'Set FACTORY_EXPIRES to the original approved UTC deletion time (YYYY-MM-DDTHH:MM:SSZ). Never extend a trial.' }
  return { project, zone, region: zone.slice(0, -2), network, expires }
}

export function inWindow(t: Target, now: number): boolean {
  const remaining = Date.parse(t.expires) - now
  return remaining >= 5 * 60_000 && remaining <= 45 * 60_000
}

export function createArgs(t: Target, startup: string) {
  return [
    'instances', 'create', vm, '--zone=' + t.zone,
    '--machine-type=' + machine, '--subnet=' + t.network, '--no-service-account', '--no-scopes',
    '--image-project=debian-cloud', '--image-family=debian-12', '--boot-disk-type=pd-balanced',
    '--boot-disk-size=' + diskGB + 'GB', '--boot-disk-auto-delete',
    '--instance-termination-action=DELETE', '--termination-time=' + t.expires,
    '--labels=factory=roam-trial', '--metadata=block-project-ssh-keys=TRUE,enable-guest-attributes=TRUE',
    '--metadata-from-file=startup-script=' + startup
  ]
}

export function instanceId(value: unknown): string | undefined {
  if (typeof value !== 'string' || !/^[1-9][0-9]{0,19}$/.test(value)) return
  if (BigInt(value) <= 0xffff_ffff_ffff_ffffn) return value
}

export type Resource = Record<string, unknown>
export function record(value: unknown): value is Resource {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

export function resources(value: unknown): Resource[] {
  if (!Array.isArray(value) || !value.every(record)) throw new Error()
  return value
}

export function link(t: Target, path: string) {
  return 'https://www.googleapis.com/compute/v1/projects/' + t.project + '/' + path
}

export function subnet(t: Target) {
  return link(t, 'regions/' + t.region + '/subnetworks/' + t.network)
}

export function network(t: Target) {
  return link(t, 'global/networks/' + t.network)
}

function onlyIapSsh(rule: Resource) {
  const ranges = rule.sourceRanges
  const allow = rule.allowed
  if (!Array.isArray(ranges) || ranges.length !== 1 || ranges[0] !== '35.235.240.0/20') return false
  if (rule.sourceTags || rule.sourceServiceAccounts || !Array.isArray(allow) || allow.length !== 1) return false
  const ssh = allow[0]
  return record(ssh) && ssh.IPProtocol === 'tcp' && Array.isArray(ssh.ports) &&
    ssh.ports.length === 1 && ssh.ports[0] === '22'
}

function denyAll(rule: Resource) {
  const ranges = rule.sourceRanges
  return !rule.disabled && rule.direction === 'INGRESS' && !rule.targetTags && !rule.targetServiceAccounts &&
    Array.isArray(ranges) && ranges.includes('0.0.0.0/0') &&
    Array.isArray(rule.denied) && rule.denied.some(d => record(d) && d.IPProtocol === 'all')
}

function safeIngress(rules: Resource[]) {
  return rules.some(denyAll) && rules.every(rule => rule.disabled === true || rule.direction === 'EGRESS' ||
    (rule.direction === 'INGRESS' && (onlyIapSsh(rule) ||
      (!rule.allowed && Array.isArray(rule.denied) && rule.denied.length > 0))))
}

export function effectiveIngress(t: Target, value: unknown) {
  if (!record(value) || Object.keys(value).some(key => !['firewalls', 'firewallPolicys'].includes(key))) return false
  const rules = resources(value.firewalls)
  return (value.firewallPolicys === undefined || resources(value.firewallPolicys).length === 0) &&
    rules.every(rule => rule.network === network(t)) && safeIngress(rules)
}

function absent(value: unknown) {
  return value === undefined || (Array.isArray(value) && value.length === 0)
}

export function drift(t: Target, instance: Resource, disk: Resource, startup: string) {
  const zone = link(t, 'zones/' + t.zone)
  const failures: string[] = []
  if (instance.name !== vm || instance.zone !== zone || instance.selfLink !== zone + '/instances/' + vm ||
    !record(instance.labels) ||
    instance.labels.factory !== 'roam-trial') failures.push('target')
  if (instance.status !== 'RUNNING') failures.push('not running')
  if (instance.machineType !== zone + '/machineTypes/' + machine || !absent(instance.guestAccelerators))
    failures.push('machine')
  if (!absent(instance.serviceAccounts)) failures.push('cloud identity')
  const schedule = instance.scheduling
  if (!record(schedule) || schedule.instanceTerminationAction !== 'DELETE' ||
    typeof schedule.terminationTime !== 'string' || Date.parse(schedule.terminationTime) !== Date.parse(t.expires) ||
    instance.deletionProtection === true) failures.push('deletion deadline')
  const nics = resources(instance.networkInterfaces)
  if (nics.length !== 1 || nics[0].network !== network(t) || nics[0].subnetwork !== subnet(t) ||
    nics[0].name !== 'nic0' || nics[0].stackType !== 'IPV4_ONLY' || instance.canIpForward === true)
    failures.push('network')
  const disks = resources(instance.disks)
  const boot = disks[0]
  if (disks.length !== 1 || boot.boot !== true || boot.autoDelete !== true ||
    boot.source !== zone + '/disks/' + vm || disk.selfLink !== boot.source ||
    disk.name !== vm || disk.zone !== zone || String(disk.sizeGb) !== String(diskGB) ||
    disk.type !== zone + '/diskTypes/pd-balanced' || disk.status !== 'READY' ||
    !String(disk.sourceImage).startsWith('https://www.googleapis.com/compute/v1/projects/debian-cloud/global/images/debian-12-'))
    failures.push('boot disk or auto-delete')
  const items = record(instance.metadata) ? resources(instance.metadata.items) : []
  if (items.length !== 3 || !items.some(i => i.key === 'startup-script' && i.value === startup) ||
    !items.some(i => i.key === 'enable-guest-attributes' && i.value === 'TRUE') ||
    !items.some(i => i.key === 'block-project-ssh-keys' && i.value === 'TRUE')) failures.push('startup configuration')
  return failures
}
