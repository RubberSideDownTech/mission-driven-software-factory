import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { digest } from './loop.ts';
import type { analyze, Archive } from './archive.ts';

type Measurement = string | number | boolean | null;
type Analysis = ReturnType<typeof analyze>;

function csv(rows:Record<string,Measurement>[], emptyHeader?:string) {
  if (!rows.length && emptyHeader) return emptyHeader+'\n';
  const keys = Object.keys(rows[0]);
  function cell(value:Measurement) {
    if (value === null) return '';
    if (typeof value === 'string' && !/^[a-z0-9][a-z0-9._-]*$/i.test(value)) throw Error('Unexpected export label');
    return String(value);
  }
  return [keys.join(','),...rows.map(row=>keys.map(k=>cell(row[k])).join(','))].join('\n')+'\n';
}

export function summarize(trials:Analysis['trials']) {
  return [...new Set(trials.map(t=>t.workflow))].map(workflow=>{
    const rows=trials.filter(r=>r.workflow===workflow);
    const accepted=rows.filter(r=>r.outcome==='accepted');
    const timed=rows.filter(r=>r.elapsedMs!==null);
    const total=timed.reduce((n,r)=>n+r.elapsedMs!,0);
    return {workflow,planned:rows.length,accepted:accepted.length,
      correct:rows.filter(r=>r.correctness===true).length,
      incorrect:rows.filter(r=>r.correctness===false).length,
      unscored:rows.filter(r=>r.correctness===null).length,
      correctAcceptances:accepted.filter(r=>r.correctness===true).length,
      falseAcceptances:accepted.filter(r=>r.correctness===false).length,
      unscoredAcceptances:accepted.filter(r=>r.correctness===null).length,
      firstFalseRejections:rows.filter(r=>r.initialCorrect===true && r.routes.find(s=>s.governing)?.result==='FAILED').length,
      revisions:rows.reduce((n,r)=>n+r.revisions,0),escalations:rows.reduce((n,r)=>n+r.escalations,0),
      timed:timed.length,meanMs:timed.length?total/timed.length:null};
  });
}

export function publishable(path:string,archive:Archive,data:Analysis) {
  const trials = data.trials.map(t=>({id:t.id,sample:t.sample,workflow:t.workflow,outcome:t.outcome,
    firstVerdict:t.routes.find(s=>s.governing)?.result ?? null,initialCorrect:t.initialCorrect,correct:t.correctness,
    elapsedMs:t.elapsedMs,firstReviewMs:t.firstReviewMs,revisions:t.revisions,unchangedAttempts:t.unchangedAttempts,
    escalations:t.escalations,attempts:t.attempts,calls:t.calls,dollars:t.dollars}));
  const responses = new Map(archive.events.filter(e=>e.kind==='response').map(e=>[e.call,e]));
  const calls = archive.events.filter(e=>e.kind==='request').map(e=>{
    const r=responses.get(e.call);
    return {trial:e.trial,round:e.round,role:e.round===-1?'generation':e.role,call:e.call,model:e.model,
      status:!r || r.reason==='exception'?'unconfirmed':r.stopped?'completed':'unsuccessful',
      elapsedMs:r?.ms ?? null,input:r?.usage?.input ?? null,output:r?.usage?.output ?? null,
      cacheRead:r?.usage?.cacheRead ?? null,cacheWrite:r?.usage?.cacheWrite ?? null};
  });
  const generations=data.generation.map(({sample,outcome,attempts,calls,elapsedMs})=>({sample,outcome,attempts,calls,elapsedMs}));
  const summary = {format:archive.plan.format,spec:data.spec,run:data.run,sealed:archive.sealed,
    generations:generations.length,completedGenerations:generations.filter(g=>g.outcome==='generated').length,
    workflows:summarize(data.trials)};
  const tables={'generations.csv':csv(generations,'sample,outcome,attempts,calls,elapsedMs'),'trials.csv':csv(trials),'calls.csv':csv(calls,'trial,round,role,call,model,status,elapsedMs,input,output,cacheRead,cacheWrite')};
  const measurements=Object.fromEntries(Object.entries(tables).map(([name,contents])=>[name,digest(contents)]));
  const files={...tables,'summary.json':JSON.stringify({...summary,measurements},null,2)+'\n'};
  mkdirSync(path,{mode:0o700});
  for (const [name,contents] of Object.entries(files)) writeFileSync(join(path,name),contents,{flag:'wx',mode:0o600});
  return summary;
}
