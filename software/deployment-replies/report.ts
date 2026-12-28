export type Request = { action: 'deploy' | 'status'; id: string }

const next = {
  pending: 'Not submitted. Check the selected request before running ./factory deploy.',
  accepted: 'Not verified. Follow progress with ./factory status.',
  running: 'Not verified. Follow progress with ./factory status.',
  refused: 'Check operator authorization and the selected request with the pipeline owner.',
  failed: 'Check failed. Inspect the pipeline record before any further changes.',
  unknown: 'Do not resubmit. Reconcile the request and resources with the pipeline owner.',
  verified: 'Review the verification record in the pipeline.'
}

type State = keyof typeof next

type Resources = readonly string[] | null
type References = readonly [string, ...string[]]
type Prior = Exclude<State, 'pending' | 'refused' | 'verified'>

type Evidence =
  | { result: 'report' | 'existing'; state: 'verified'; resources: References }
  | { result: 'report'; state: Exclude<State, 'verified'>; resources: Resources }
  | { result: 'existing'; state: Prior; resources: Resources }
  | { result: 'submitted'; state: 'accepted'; resources: Resources }
  | { result: 'refused'; state: 'refused'; resources: Resources }

export type Report = Readonly<Evidence & {
  target: string
  release: string
  mode: 'simulation' | 'live'
  monthlyUsd: number | null
}>

export type Exchange = (request: Request) => Promise<unknown>
export type Failure = 'no-reply' | 'invalid-reply'

export function identifier(value: unknown): value is string {
  return typeof value === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,95}$/.test(value)
}

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

function references(value: Resources): value is References {
  return value !== null && value.length > 0
}

function knownState(value: unknown): value is State {
  return typeof value === 'string' && Object.hasOwn(next, value)
}

function evidence(action: Request['action'], result: unknown, state: unknown, resources: Resources): Evidence | undefined {
  if (!knownState(state)) return
  if (action === 'status' ? result !== 'report' : result === 'report') return
  if (state === 'verified') {
    if (result !== 'report' && result !== 'existing') return
    if (!references(resources)) return
    return { result, state, resources }
  }
  if (result === 'report') return { result, state, resources }
  if (result === 'submitted' && state === 'accepted') return { result, state, resources }
  if (result === 'refused' && state === 'refused') return { result, state, resources }
  if (result === 'existing' && state !== 'pending' && state !== 'refused') return { result, state, resources }
}

export function decode(request: Request, raw: unknown): Report | 'invalid-reply' {
  if (!record(raw)) return 'invalid-reply'
  const { id, target, release, mode, resources, monthlyUsd, result, state } = raw
  if (id !== request.id || !identifier(target) || !identifier(release)) return 'invalid-reply'
  if (mode !== 'simulation' && mode !== 'live') return 'invalid-reply'
  if (resources !== null && (!Array.isArray(resources) || !resources.every(identifier))) return 'invalid-reply'
  if (monthlyUsd !== null && (typeof monthlyUsd !== 'number' || !Number.isFinite(monthlyUsd) || monthlyUsd < 0)) return 'invalid-reply'
  const observation = evidence(request.action, result, state, resources)
  if (!observation) return 'invalid-reply'
  return { ...observation, target, release, mode, monthlyUsd }
}

export function render(observed: Report): string {
  const { mode, target, release, resources, monthlyUsd } = observed
  const lines = [
    mode === 'simulation' ? 'SIMULATION — no live deployment verified.' : 'Live pipeline report',
    `Target: ${target} | Release: ${release}`,
    `Pipeline state: ${observed.state}`,
    `Resources: ${resources === null ? 'unknown' : resources.join(', ') || 'none reported'}`,
    `Estimated monthly cost: ${monthlyUsd === null ? 'unknown' : `USD ${monthlyUsd}`}`
  ]
  if (observed.result === 'existing') lines.push('Already submitted. Nothing new started.')
  lines.push(`Next: ${next[observed.state]}`)
  return lines.join('\n')
}
