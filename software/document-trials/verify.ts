import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { digest } from './loop.ts';
import { isDeepStrictEqual } from 'node:util';

function table(path: string, header: string) {
  const [first,...lines] = readFileSync(path,'utf8').trimEnd().split(/\r?\n/);
  if (first !== header) throw Error('Missing or unexpected columns');
  const fields = first.split(',');
  return lines.map(line=>{
    const cells = line.split(',');
    if (cells.length !== fields.length) throw Error('Missing cells');
    return Object.fromEntries(fields.map((k,i)=>[k,cells[i]]));
  });
}

function measure(value: string) {
  const n = Number(value);
  if (!value.trim() || !Number.isFinite(n) || n<0) throw Error('Invalid measurement');
  return n;
}

export function verify(directory: string) {
  const trials=table(join(directory,'trials.csv'),'id,sample,workflow,outcome,firstVerdict,initialCorrect,correct,elapsedMs,firstReviewMs,revisions,unchangedAttempts,escalations,attempts,calls,dollars');
  const calls=table(join(directory,'calls.csv'),'trial,round,role,call,model,status,elapsedMs,input,output,cacheRead,cacheWrite');
  const summary=JSON.parse(readFileSync(join(directory,'summary.json'),'utf8'));
  const ids=new Set(trials.map(t=>t.id));
  if (trials.length!==ids.size || new Set(calls.map(c=>c.call)).size!==calls.length) throw Error('Repeated trial or call');
  if (!trials.length) throw Error('Empty trial table');
  const generated=table(join(directory,'generations.csv'),'sample,outcome,attempts,calls,elapsedMs');
  const generations=new Set<string>();
  for (const c of calls) {
    if (c.role==='generation') {
      if (c.round!=='-1' || generations.has(c.trial) || !trials.some(t=>t.sample===c.trial))
        throw Error('Unexpected generation');
      generations.add(c.trial);
    } else if (!ids.has(c.trial)) throw Error('Unassigned call');
    if (!['completed','unsuccessful','unconfirmed'].includes(c.status)) throw Error('Unknown call status');
    if (c.status!=='unconfirmed' || c.elapsedMs) measure(c.elapsedMs);
  }
  for (const g of generated) {
    const call=calls.find(c=>c.trial===g.sample);
    if (g.elapsedMs && call?.elapsedMs && measure(g.elapsedMs)+0.001 < measure(call.elapsedMs))
      throw Error('Generation shorter than recorded call');
    if (g.elapsedMs) measure(g.elapsedMs);
    if (!['generated','not-started','interrupted','generation-error'].includes(g.outcome)) throw Error('Invalid generation outcome');
    if (!trials.some(t=>t.sample===g.sample) || (call?1:0)!==measure(g.attempts) ||
        g.calls!==(call?.status==='unconfirmed'?'':call?'1':'0') ||
        (g.outcome==='generated' && (call?.status!=='completed'||!g.elapsedMs)))
      throw Error('Generation accounting mismatch');
    generations.delete(g.sample);
  }
  if (generations.size) throw Error('Missing generation row');
  for (const t of trials) {
    const group = calls.filter(c=>c.trial===t.id);
    if (!['accepted','incomplete','non-convergent','interrupted','not-started','workflow-error'].includes(t.outcome))
      throw Error('Invalid workflow outcome');
    for (const key of ['firstReviewMs','elapsedMs','dollars','calls','attempts','escalations','revisions','unchangedAttempts'])
      if (t[key]) measure(t[key]);
    if (!['jev','reasoning','hybrid'].includes(t.workflow) || group.some(c =>
      !['jev','reasoning','author'].includes(c.role) ||
      c.role!=='author' && t.workflow!=='hybrid' && c.role!==t.workflow))
      throw Error('Role contradicts workflow');
    const finished=!['interrupted','not-started','workflow-error'].includes(t.outcome);
    const unknown=group.some(c=>c.status==='unconfirmed');
    if (finished && (!group.length || group.some(c=>c.status!=='completed'))) throw Error('Outcome lacks completed calls');
    if (t.outcome==='not-started' && group.length) throw Error('Unstarted trial contains calls');
    if ((unknown ? t.calls!=='' : measure(t.calls)!==group.length) || group.length!==measure(t.attempts) ||
        finished && group.filter(c=>c.role==='author').length!==measure(t.revisions)+measure(t.unchangedAttempts))
      throw Error('Call accounting mismatch');
    if ((finished || t.outcome==='workflow-error')!==Boolean(t.elapsedMs) || !finished && summary.sealed) throw Error('Inconsistent completion');
    const escalations=t.workflow==='hybrid'?group.filter(c=>c.role==='reasoning').length:0;
    if (escalations!==measure(t.escalations)) throw Error('Escalation mismatch');
    if (!['true','false',''].includes(t.correct) || !['true','false',''].includes(t.initialCorrect))
      throw Error('Invalid score');
  }
  const workflows = [...new Set(trials.map(t=>t.workflow))].map(workflow=>{
    const rows=trials.filter(t=>t.workflow===workflow);
    const passes=rows.filter(t=>t.outcome==='accepted');
    const count=(key:string) => rows.reduce((n,t)=>n+measure(t[key]),0);
    const times=rows.filter(t=>t.elapsedMs).map(t=>measure(t.elapsedMs));
    return {workflow,planned:rows.length,accepted:passes.length,
      correct:rows.filter(t=>t.correct==='true').length,
      incorrect:rows.filter(t=>t.correct==='false').length,
      unscored:rows.filter(t=>!t.correct).length,
      correctAcceptances:passes.filter(t=>t.correct==='true').length,
      falseAcceptances:passes.filter(t=>t.correct==='false').length,
      unscoredAcceptances:passes.filter(t=>!t.correct).length,
      firstFalseRejections:rows.filter(t=>t.initialCorrect==='true' && t.firstVerdict==='FAILED').length,
      revisions:count('revisions'),escalations:count('escalations'),timed:times.length,meanMs:times.length?times.reduce((n,t)=>n+t,0)/times.length:null};
  });
  if (summary.generations!==generated.length || summary.completedGenerations!==generated.filter(g=>g.outcome==='generated').length ||
      !isDeepStrictEqual(workflows,summary.workflows))
    throw Error('Summary differs from measurements');
  const usage=[...new Set(calls.map(c=>c.model))].map(model=>{
    const rows=calls.filter(c=>c.model===model);
    const sum=(key:string)=>{
      const measured=rows.map(row=>row[key]===''?null:measure(row[key]));
      return measured.includes(null)?null:measured.reduce<number>((n,v)=>n+v!,0);
    };
    return {model,attempts:rows.length,calls:rows.some(r=>r.status==='unconfirmed')?null:rows.length,input:sum('input'),output:sum('output'),cacheRead:sum('cacheRead'),cacheWrite:sum('cacheWrite')};
  });
  for (const name of ['trials.csv','calls.csv','generations.csv']) {
    if (summary.measurements?.[name]!==digest(readFileSync(join(directory,name),'utf8')))
      throw Error('Measurement fingerprint mismatch: '+name);
  }
  return {verified:true,sealed:summary.sealed,trials:trials.length,generations:generated.length,usage,workflows};
}
