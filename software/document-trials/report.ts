import { digest } from './loop.ts';
import type { Event, Packet, Trial } from './loop.ts';

export type Plan = {trials: Trial[]; samples: Record<string, Packet>; limit: number};

function sum(values: (number | undefined)[]) {
  let total = 0;
  for (const value of values) {
    if (value === undefined || !Number.isFinite(value)) return null;
    total += value;
  }
  return total;
}

export function readJournal(text: string, warn: (message: string) => void): Event[] {
  const lines = text.split('\n');
  if (lines.pop()) warn('Incomplete final journal line ignored; only fully recorded events are included.');
  return lines.map(line => JSON.parse(line));
}

type Score = {hash:string; correct:boolean; reason:string; scorer:string};

export function report(plan: Plan, events: Event[], check: (original:string, current:string) => unknown, scores: Score[] = []) {
  const byHash = new Map<string, Score>();
  for (const score of scores) {
    if (byHash.has(score.hash) || typeof score.correct !== 'boolean' || !score.reason || !score.scorer)
      throw Error('Missing or ambiguous independent score');
    byHash.set(score.hash,score);
  }
  return plan.trials.map(({id,sample,workflow}) => {
    const rows = events.filter(e => e.trial === id);
    const packet = structuredClone(plan.samples[sample]);
    const original = packet.state.artifact;
    let revisions = 0;
    let unchangedAttempts = 0;
    for (const e of rows) {
      if ((e.kind === 'start' || e.kind === 'assessment') && digest(packet) !== e.packetHash)
        throw Error('Archive packet mismatch: '+id);
      if (e.kind === 'revision') {
        if (packet.state.artifact === e.artifact) unchangedAttempts++;
        else revisions++;
        packet.state.artifact = e.artifact;
      }
    }
    const calls = rows.filter(e => e.kind === 'request');
    const responses = rows.filter(e => e.kind === 'response');
    const stages = rows.filter(e => e.kind === 'assessment');
    const end = rows.find(e => e.kind === 'end');
    const first = stages.filter(e => e.round === 0);
    const failure = rows.find(e=>e.kind==='failure');
    const outcome = end?.outcome ?? failure?.reason ?? (rows.length ? 'interrupted' : 'not-started');
    const finalHash = rows.length ? digest(packet.state.artifact) : null;
    const score = end && finalHash ? byHash.get(finalHash) : undefined;
    const usage = [...new Set(calls.map(c => c.model))].map(model => {
      const requests = calls.filter(c => c.model === model);
      const results = requests.map(c => responses.find(e => e.call === c.call));
      return {model, attempts:requests.length,
        calls:results.every(r => r && r.reason !== 'exception') ? requests.length : null, ms:sum(results.map(r => r?.ms)),
        input:sum(results.map(r => r?.usage?.input)), output:sum(results.map(r => r?.usage?.output)),
        cacheRead:sum(results.map(r => r?.usage?.cacheRead)), cacheWrite:sum(results.map(r => r?.usage?.cacheWrite))};
    });
    return {
      id, workflow, sample, outcome, elapsedMs:end?.ms ?? failure?.ms ?? null,
      firstReviewMs:first.some(e => e.governing) ? sum(first.map(e => e.ms)) : null,
      attempts:calls.length, calls:usage.some(m=>m.calls===null) ? null : calls.length,
      usage, dollars:null, revisions, unchangedAttempts,
      routes:stages.map(e => ({round:e.round, role:e.role, governing:e.governing,
        result:'verdict' in e.judgment ? e.judgment.verdict : 'incomplete',
        blocked:e.blocked, findings:'findings' in e.judgment ? e.judgment.findings.map(f => f.requirement.split(' ')[0]) : []})),
      checks:rows.length ? check(original,packet.state.artifact) : null,
      finalHash,
      correctness:score ? (score.correct ? 'correct' : 'incorrect') : 'unscored',
      assessment:score ?? null,
    };
  });
}
