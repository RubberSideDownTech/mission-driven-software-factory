import { decode, render, type Exchange, type Failure, type Report, type Request } from './report.ts'

async function read(request: Request, exchange: Exchange): Promise<Report | Failure> {
  let raw: unknown
  try {
    raw = await exchange(request)
  } catch {
    return 'no-reply'
  }
  return decode(request, raw)
}

export async function query(request: Request, exchange: Exchange): Promise<string | undefined> {
  const answer = await read(request, exchange)
  return typeof answer === 'string' ? undefined : render(answer)
}
