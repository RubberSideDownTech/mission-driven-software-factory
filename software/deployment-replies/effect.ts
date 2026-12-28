import * as Context from 'effect/Context'
import * as Effect from 'effect/Effect'
import { decode, render, type Exchange, type Failure, type Report, type Request } from './report.ts'

class Pipeline extends Context.Service<Pipeline, Exchange>()('Pipeline') {}

function read(request: Request): Effect.Effect<Report, Failure, Pipeline> {
  return Effect.gen(function* () {
    const exchange = yield* Pipeline
    const raw = yield* Effect.tryPromise({
      try: () => exchange(request),
      catch: (): Failure => 'no-reply'
    })
    const answer = decode(request, raw)
    if (answer === 'invalid-reply') return yield* Effect.fail(answer)
    return answer
  })
}

export function query(request: Request, exchange: Exchange): Promise<string | undefined> {
  const supplied = Effect.provideService(read(request), Pipeline, exchange)
  return Effect.runPromise(Effect.match(supplied, {
    onSuccess: render,
    onFailure: () => undefined
  }))
}
