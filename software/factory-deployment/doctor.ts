import { execFile } from 'node:child_process'
import { statSync } from 'node:fs'
import { identifier } from './report.ts'

type Finding = { result: 'PASS' | 'MISSING' | 'UNKNOWN'; check: string; detail: string }
const pass = (check: string, detail: string): Finding => ({ result: 'PASS', check, detail })
const missing = (check: string, detail: string): Finding => ({ result: 'MISSING', check, detail })
const unknown = (check: string, detail: string): Finding => ({ result: 'UNKNOWN', check, detail })

export function socketPath(path: string | undefined): path is string {
  return !!path?.startsWith('/') && Buffer.byteLength(path) <= 100
}

function localSocket(path?: string): Finding {
  const fix = 'Set FACTORY_PIPELINE_SOCKET to the absolute Unix socket path supplied by the pipeline (up to 100 bytes).'
  if (!socketPath(path)) return missing('Pipeline socket', fix)
  try {
    return statSync(path).isSocket() ? pass('Pipeline socket', 'Socket file exists.') : missing('Pipeline socket', fix)
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code
    if (code === 'ENOENT' || code === 'ENOTDIR') return missing('Pipeline socket', fix)
    return unknown('Pipeline socket', 'Check directory access and the configured path.')
  }
}

type Probe = { kind: 'ok'; value: string } | { kind: 'absent' | 'unavailable' }

function probe(tool: 'gcloud' | 'tailscale', ...args: string[]): Promise<Probe> {
  return new Promise(resolve => {
    const child = execFile(tool, args, {
      timeout: 15000, maxBuffer: 1024 * 1024, killSignal: 'SIGKILL',
      env: { ...process.env, CLOUDSDK_CORE_DISABLE_PROMPTS: '1', CLOUDSDK_COMPONENT_MANAGER_DISABLE_UPDATE_CHECK: '1' }
    }, (error, output) => {
      if (!error) resolve({ kind: 'ok', value: output.trim() })
      else resolve({ kind: error.code === 'ENOENT' ? 'absent' : 'unavailable' })
    })
    child.stdin?.end()
  })
}

async function tailscale(): Promise<Finding[]> {
  const status = await probe('tailscale', 'status', '--json')
  if (status.kind === 'absent') return [
    missing('Tailscale CLI', 'Install Tailscale and add tailscale to PATH.'),
    unknown('Tailscale connection', 'Check again once the CLI is available.')
  ]
  return [connection(status)]
}

function connection(status: Probe): Finding {
  const unavailable = unknown('Tailscale', 'Open Tailscale and check tailscale status privately.')
  if (status.kind !== 'ok') return unavailable
  try {
    const data = JSON.parse(status.value)
    if (data.BackendState === 'Running' && data.Self?.Online === true) return pass('Tailscale', 'This device is connected.')
    if (['NeedsLogin', 'Stopped', 'NeedsMachineAuth'].includes(data.BackendState) || data.Self?.Online === false) {
      return missing('Tailscale', 'Connect and approve this device in Tailscale.')
    }
  } catch { return unavailable }
  return unavailable
}

function setting(name: 'project' | 'compute/zone', result: Probe): Finding {
  const hint = `Check gcloud config get ${name}.`
  if (result.kind !== 'ok') return unknown(name, hint)
  if (!result.value || result.value === '(unset)') return missing(name, `Select ${name} in the operator configuration. ${hint}`)
  const pattern = name === 'project' ? /^[a-z][a-z0-9-]{4,28}[a-z0-9]$/ : /^[a-z][a-z0-9-]{1,50}-[a-z]$/
  if (!pattern.test(result.value)) return unknown(name, hint)
  return pass(name, result.value)
}

function billing(result: Probe): Finding {
  if (result.kind === 'ok') {
    if (result.value.toLowerCase() === 'true') return pass('Billing', 'Enabled.')
    if (result.value.toLowerCase() === 'false') return missing('Billing', 'Ask the project owner to link an active billing account.')
  }
  return unknown('Billing', 'Check project access and billing visibility in Google Cloud.')
}

function compute(result: Probe): Finding {
  const unavailable = unknown('Compute Engine API', 'Check access to the enabled services list in Google Cloud.')
  if (result.kind !== 'ok') return unavailable
  try {
    const services = JSON.parse(result.value)
    if (!Array.isArray(services) || !services.every(item => typeof item?.config?.name === 'string')) return unavailable
    return services.some(item => item.config.name === 'compute.googleapis.com')
      ? pass('Compute Engine API', 'Enabled.')
      : missing('Compute Engine API', 'Ask the project owner to enable compute.googleapis.com.')
  } catch { return unavailable }
}

async function google(): Promise<Finding[]> {
  const account = await probe('gcloud', 'auth', 'list', '--filter=status:ACTIVE', '--format=value(status)')
  if (account.kind === 'absent') return [
    missing('Google Cloud CLI', 'Install gcloud and add it to PATH before checking Google Cloud.'),
    unknown('Account, project, compute/zone, billing, Compute Engine API and zone availability', 'Check again once gcloud is available.')
  ]
  const auth = account.kind !== 'ok' || (account.value && account.value !== 'ACTIVE')
    ? unknown('Account', 'Check gcloud auth list in the operator terminal.')
    : account.value ? pass('Account', 'An active gcloud account is selected.')
      : missing('Account', 'Sign in with gcloud auth login only in the operator terminal.')
  const project = setting('project', await probe('gcloud', 'config', 'get', 'project'))
  const zone = setting('compute/zone', await probe('gcloud', 'config', 'get', 'compute/zone'))
  const findings = [auth, project, zone]
  if (auth.result !== 'PASS' || project.result !== 'PASS') {
    return [...findings, unknown('Billing, Compute Engine API and zone availability', 'Resolve account and project checks first.')]
  }
  const scope = `--project=${project.detail}`
  const bill = billing(await probe('gcloud', 'billing', 'projects', 'describe', project.detail, '--format=value(billingEnabled)'))
  const api = compute(await probe('gcloud', 'services', 'list', '--enabled', scope, '--format=json(config.name)'))
  findings.push(bill, api)
  if (zone.result !== 'PASS' || api.result !== 'PASS') {
    return [...findings, unknown('Zone availability', 'Resolve zone selection and Compute Engine API checks first.')]
  }
  const status = await probe('gcloud', 'compute', 'zones', 'describe', zone.detail, scope, '--format=value(status)')
  if (status.kind === 'ok' && status.value === 'UP') findings.push(pass('Zone availability', 'UP.'))
  else if (status.kind === 'ok' && status.value === 'DOWN') findings.push(missing('Zone availability', 'Zone down. Wait or select another zone.'))
  else findings.push(unknown('Zone availability', 'Verify the selected zone and read permissions in Google Cloud.'))
  return findings
}

function summary(findings: Finding[]): number {
  const missingCount = findings.filter(item => item.result === 'MISSING').length
  const unknownCount = findings.filter(item => item.result === 'UNKNOWN').length
  if (unknownCount) {
    console.log(`Checks incomplete: ${unknownCount} unknown, ${missingCount} missing. Resolve the items above and rerun ./factory doctor.`)
    return 1
  }
  if (missingCount) {
    console.log(`Setup needs attention: ${missingCount} missing. Correct the items above and rerun ./factory doctor.`)
    return 3
  }
  console.log('All prerequisite checks passed. This is not deployment authorization.')
  return 0
}

export async function doctor(env: NodeJS.ProcessEnv): Promise<number> {
  const findings = [
    pass('Bun', 'CLI runtime started.'),
    identifier(env.FACTORY_REQUEST_ID)
      ? pass('Request ID', 'Format valid.')
      : missing('Request ID', 'Obtain FACTORY_REQUEST_ID from the pipeline. See ./factory --help.'),
    localSocket(env.FACTORY_PIPELINE_SOCKET)
  ]
  if (env.REMOTE_CONTAINERS || env.REMOTE_CONTAINERS_IPC || env.CODESPACES || env.SCB_FACTORY_ROOT) {
    const outside = 'Rerun ./factory doctor in a trusted operator terminal outside the devcontainer. Do not sign in here.'
    findings.push(unknown('GCP checks blocked', outside), unknown('Tailscale check blocked', outside))
  } else {
    console.log('Checking the active gcloud configuration and Tailscale. Confirm the project and zone in the report.')
    findings.push(...await google(), ...await tailscale())
  }
  for (const { result, check, detail } of findings) console.log(`${result.padEnd(8)} ${check}: ${detail}`)
  console.log('Not checked: pipeline reachability, provisioning permissions, quota, actual cost, private access or deployment success.')
  return summary(findings)
}
