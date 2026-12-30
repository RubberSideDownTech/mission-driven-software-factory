import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const args = process.argv.slice(2)
const home = process.env.HOME!
const fault = process.env.FAULT
const name = 'factory-roam'
const id = '9988776655443322111'
const state = join(home, 'observed')
const project = 'synthetic-lab'
const prefix = 'https://www.googleapis.com/compute/v1/projects/' + project
const zone = prefix + '/zones/us-central1-a'
const network = prefix + '/global/networks/private-lab'
const selfLink = prefix + '/regions/us-central1/subnetworks/private-lab'
const diskLink = zone + '/disks/' + name
const deny = { network, direction: 'INGRESS', sourceRanges: ['0.0.0.0/0'], denied: [{ IPProtocol: 'all' }] }
const firewall = { network, direction: 'INGRESS', sourceRanges: ['0.0.0.0/0'],
  allowed: [{ IPProtocol: 'tcp', ports: ['22'] }] }

appendFileSync(join(home, 'calls'), JSON.stringify(args) + '\n')
const command = args.slice(0, 3).join(' ')
function provider() {
  if (command === 'config get project')
    return fault === 'conflicting projects' ? 'unrelated' : project
  if (!args.includes('--project=' + project) || !args.includes('--format=json')) throw new Error()
  if (fault === 'no active account') {
    console.error('ERROR: (gcloud.compute.instances.list) You do not currently have an active account selected.')
    throw new Error()
  }
  if (fault === 'a successful create with warnings')
    console.error('WARNING: This command is using service account impersonation. All API calls will be executed as [test].')
  if (fault === 'access denied' || fault === 'denied inspection') throw new Error()
  const created = existsSync(state)
  switch (command) {
    case 'compute instances list':
      if (fault === 'partial inventory') console.error('WARNING: omitted a zone')
      if (fault === 'an incomplete response') return {}
      if (fault === 'a surviving VM') return [{ name }]
      if (!created || fault === 'a missing VM') return []
      return [{
        id: fault === 'a replacement before post-create inspection' || fault === 'a replacement before connect' ? '9988776655443322112' : id,
        name, selfLink: zone + '/instances/' + name, zone: fault === 'a different zone' ? zone + 'x' : zone,
        status: fault === 'the VM has stopped' ? 'TERMINATED' : 'RUNNING',
        labels: fault === 'a missing trial label' ? {} : { factory: 'roam-trial' },
        machineType: zone + '/machineTypes/' + (fault === 'a larger machine' ? 'e2-standard-8' : 'e2-medium'),
        guestAccelerators: fault === 'a GPU' ? [{}] : [],
        serviceAccounts: fault === 'an attached identity' ? [{}] : [],
        scheduling: {
          terminationTime: fault === 'a later deletion deadline' ? '2099-01-01T00:00:00Z' : process.env.FACTORY_EXPIRES,
          instanceTerminationAction: fault === 'stop instead of delete' ? 'STOP' : 'DELETE'
        },
        disks: [{ boot: true, autoDelete: fault !== 'a retained boot disk', source: diskLink }],
        networkInterfaces: fault === 'another network interface' ? [{}, {}] :
          [{ name: 'nic0', stackType: 'IPV4_ONLY',
            network: fault === 'a different VM network' ? network + '-other' : network,
            subnetwork: fault === 'a different VM subnet' ? selfLink + '-other' : selfLink }],
        metadata: { items: [
          { key: 'startup-script', value: fault === 'a changed startup script' ? 'other' : readFileSync(state, 'utf8') },
          { key: 'block-project-ssh-keys', value: 'TRUE' },
          { key: 'enable-guest-attributes', value: fault === 'a disabled guest attribute setting' ? 'FALSE' : 'TRUE' }
        ] }
      }]
    case 'compute instances describe': {
      const after = existsSync(join(home, 'attempt'))
      if (after && fault === 'a failed final identity read') throw new Error()
      const replaced = fault === 'a replacement while reading attributes' ||
        (after && fault === 'a replacement during the handshake')
      return { name, zone, id: replaced ? '9988776655443322112' : id,
        status: fault === 'a stopped VM after reading attributes' ? 'TERMINATED' : 'RUNNING' }
    }
    case 'compute disks list':
      if (fault === 'an unrelated disk') return [{ name: 'another-disk' }]
      return created ? [{ name, zone, selfLink: diskLink, status: 'READY',
        type: zone + '/diskTypes/pd-balanced', sizeGb: fault === 'an oversized disk' ? '100' : '30',
        sourceImage: 'https://www.googleapis.com/compute/v1/projects/debian-cloud/global/images/debian-12-example' }] : []
    case 'compute zones describe':
      return { selfLink: zone, status: fault === 'an unavailable zone' ? 'DOWN' : 'UP' }
    case 'compute networks subnets':
      if (fault === 'a missing subnet') {
        console.error('ERROR: The requested resource was not found')
        throw new Error()
      }
      return { network: fault === 'a different network' ? 'wrong' : network, selfLink, stackType: 'IPV4_ONLY' }
    case 'compute network-firewall-policies get-effective-firewalls':
      if (!args.includes('--region=us-central1') || !args.includes('--network=private-lab') ||
        fault === 'unreadable network policies') throw new Error()
      if (fault === 'an inherited public allow') return {
        firewalls: [deny], firewallPolicys: [{ type: 'HIERARCHY', rules: [{ action: 'allow', direction: 'INGRESS' }] }]
      }
      return { firewalls: fault === 'public SSH' ? [deny, firewall] : fault === 'no explicit ingress denial' ? [] : [deny] }
    case 'compute instances network-interfaces':
      if (fault === 'omitted effective rules') return {}
      return { firewalls: fault === 'effective public SSH' ? [deny, firewall] : [deny] }
    case 'compute instances create': {
      const script = args.find(a => a.startsWith('--metadata-from-file=startup-script='))!.split('=')[2]
      writeFileSync(state, readFileSync(script))
      if (fault === 'a lost reply after creation') throw new Error()
      if (fault === 'a successful create with warnings') console.error('WARNING: DISK_SIZE_LARGER_THAN_IMAGE_SIZE')
      if (fault === 'a missing creation ID') return [{ name, zone }]
      if (fault === 'a malformed creation ID') return [{ name, zone, id: 'PRIVATE PROVIDER DETAIL' }]
      if (fault === 'an unquoted creation ID') return [{ name, zone, id: Number(id) }]
      if (fault === 'an oversized creation ID') return [{ name, zone, id: '18446744073709551616' }]
      return [{ name, zone, id }]
    }
    default: throw new Error()
  }
}

try {
  const response = provider()
  console.log(typeof response === 'string' ? response : JSON.stringify(response))
} catch {
  console.error('PRIVATE PROVIDER DETAIL')
  process.exitCode = 1
}
