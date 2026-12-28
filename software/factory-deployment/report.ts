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

type Outcome =
  | { result: 'report'; state: State }
  | { result: 'submitted'; state: 'accepted' }
  | { result: 'existing'; state: Exclude<State, 'pending' | 'refused'> }
  | { result: 'refused'; state: 'refused' }

export function identifier(value: unknown): value is string {
  return typeof value === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,95}$/.test(value)
}

function outcome(action: Request['action'], result: unknown, state: unknown): Outcome {
  if (typeof state !== 'string' || !Object.hasOwn(next, state)) throw Error()
  if (action === 'status') {
    if (result === 'report') return { result, state: state as State }
  } else {
    if (result === 'submitted' && state === 'accepted') return { result, state }
    if (result === 'refused' && state === 'refused') return { result, state }
    if (result === 'existing' && state !== 'pending' && state !== 'refused') {
      return { result, state: state as Exclude<State, 'pending' | 'refused'> }
    }
  }
  throw Error()
}

export function report(request: Request, reply: unknown): string {
  if (!reply || typeof reply !== 'object') throw Error()
  const { id, target, release, mode, resources, monthlyUsd, result, state } = reply as Record<string, unknown>
  if (id !== request.id || !identifier(target) || !identifier(release)) throw Error()
  if (mode !== 'simulation' && mode !== 'live') throw Error()
  if (resources !== null && (!Array.isArray(resources) || !resources.every(identifier))) throw Error()
  if (monthlyUsd !== null && (typeof monthlyUsd !== 'number' || !Number.isFinite(monthlyUsd) || monthlyUsd < 0)) throw Error()
  const observed = outcome(request.action, result, state)
  if (observed.state === 'verified' && !resources?.length) throw Error()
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
