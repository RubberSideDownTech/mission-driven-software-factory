import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { randomUUID } from 'node:crypto';
import { digest } from './loop.ts';
import { instructions as originalReviewInstruction } from '../artifact-review/reasoning-judge.ts';
import { makeJevJudge } from '../artifact-review/jev-judge.ts';
import { validReview, repairBlocker, feedbackVersion } from '../artifact-review/feedback.ts';
import type { Event, Packet } from './loop.ts';
import { fixedRepairPolicy, legacyFixedHold } from './decisions.ts';
import type { Plan } from './report.ts';
import { readJournal, report } from './report.ts';
import type { Study } from './study.ts';

export type Rating = {id:string; correct:boolean; reason:string};
export type Sheet = {run:string; mapping:string; scorer:string; ratings:Rating[]};
type FrozenStudy = Study & {settings?:{feedbackVersion?:string;instruction:string;generateInstruction:string;reviewInstruction?:string};configuration?: Record<string,{model:string;provider:string;reasoning?:string;maxRetries:number}>};
export type Archive = {plan:FrozenStudy; events:Event[]; fingerprint:string; sealed:boolean};

export async function readStudy(directory:string):Promise<Archive> {
  const read = (file:string) => readFileSync(join(directory,file),'utf8');
  const plan = JSON.parse(read('plan.json'));
  if (plan.format !== 'decision-study-1') throw Error('Use report for legacy comparisons');
  const journal = read('events.jsonl');
  const sealed = existsSync(join(directory,'seal.json'));
  const fingerprint = digest([plan,journal]);
  if (digest(plan) !== read('plan.sha256') || sealed && JSON.parse(read('seal.json')).fingerprint !== fingerprint)
    throw Error('Changed run evidence');
  if (sealed && !journal.endsWith('\n')) throw Error('Sealed archive contains a torn record');
  const events = readJournal(journal, message=>console.error(message));
  validateProtocol(plan.settings,events);
  const archive = {plan,events,fingerprint,sealed};
  if (plan.configuration) await replayClassifications(archive);
  return archive;
}

export async function seal(directory:string) {
  if (!readFileSync(join(directory,'events.jsonl'),'utf8').endsWith('\n')) throw Error('Cannot seal a torn journal');
  const archive = await readStudy(directory);
  const rows = reconstruct({...archive,sealed:true});
  if (rows.some(r=>!r.closed)) throw Error('Run did not finish');
  writeFileSync(join(directory,'seal.json'),JSON.stringify({fingerprint:archive.fingerprint}),{flag:'wx'});
}

function identity(packet:Packet) {
  return digest(packet.state);
}

function validatePath(workflow: Study['trials'][number]['workflow'], rows:Event[], limit:number, initial:string) {
  if (!rows.length) return;
  if (rows[0].kind !== 'start') throw Error('Trial has no start');
  let round = 0;
  const first = workflow === 'reasoning' ? 'reasoning' : 'jev';
  let next: 'jev'|'reasoning'|'author' = first;
  let terminal: string | undefined;
  let artifact = initial;
  let stageMs = 0;
  let callMs = 0;
  for (const e of rows.slice(1)) {
    if (e.kind==='response') callMs += e.ms;
    if (e.kind==='assessment' || e.kind==='revision') stageMs += e.ms;
    if ((e.kind==='end' || e.kind==='failure') && e.ms + 0.001 < Math.max(stageMs,callMs))
      throw Error('Trial duration shorter than its recorded work');
    if (e.kind==='failure') {
      if (e !== rows.at(-1) || terminal) throw Error('Unexpected failure event');
      return;
    }
    if (e.kind === 'end') {
      if (!terminal || terminal !== e.outcome) throw Error('Unsupported trial outcome');
      continue;
    }
    if (terminal || e.kind==='start' || e.kind==='generated' || e.round!==round || e.role!==next)
      throw Error('Unexpected trial stage');
    if (e.kind==='revision') {
      if (next!=='author') throw Error('Unauthorized revision');
      if (artifact===e.artifact) terminal='non-convergent';
      artifact=e.artifact;
      round++;
      next=first;
    }
    if (e.kind!=='assessment') continue;
    if (next==='author' || !validReview(e.judgment)) throw Error('Invalid judgment');
    const pass = 'verdict' in e.judgment && e.judgment.verdict==='PASSED';
    const escalate = workflow==='hybrid' && next==='jev' && !pass;
    if (e.governing!==!escalate) throw Error('Unexpected governing assessment');
    if (escalate) next='reasoning';
    else if ('incomplete' in e.judgment || e.blocked) terminal='incomplete';
    else if (pass) terminal='accepted';
    else if (round===limit) terminal='non-convergent';
    else next='author';
  }
}

function validateRequest(e:Extract<Event,{kind:'request'}>, packet:Packet, review:unknown, settings:FrozenStudy['settings']) {
  const request=e.request as {state?:unknown;messages?:{role:string;content:string;timestamp:number}[]};
  if (e.role==='jev') {
    if (!isDeepStrictEqual(request.state,packet.state)) throw Error('Classifier evidence changed');
    return;
  }
  if (request.messages?.length!==1 || request.messages[0].role!=='user') throw Error('Unexpected role history');
  const sent=JSON.parse(request.messages[0].content);
  const expected=e.role==='reasoning' ? packet.state :
    e.round===-1 ? {state:packet.state} : {state:packet.state,review};
  if (!isDeepStrictEqual(sent,expected)) throw Error('Submitted evidence changed');
  if (settings) {
    const systemPrompt=e.role==='reasoning' ? settings.reviewInstruction ?? originalReviewInstruction :
      e.round===-1 ? settings.generateInstruction : settings.instruction;
    const timestamp=request.messages[0].timestamp;
    if (!Number.isFinite(timestamp) || !isDeepStrictEqual(request,{
      systemPrompt, messages:[{role:'user',content:JSON.stringify(expected),timestamp}],
    })) throw Error('Role prompt or message changed');
  }
}

type ResponseEvent = Extract<Event,{kind:'response'}>;
type ResultEvent = Extract<Event,{kind:'generated'|'revision'|'assessment'}>;

async function replayClassifications({plan,events,sealed}:Archive) {
  type Request = Extract<Event,{kind:'request'}>;
  const responses = new Map(events.filter(e=>e.kind==='response').map(e=>[e.call,e]));
  const groups = new Map<string,{pending:Request[]; assessment?:Extract<Event,{kind:'assessment'}>}>();
  for (const e of events) {
    if (!('role' in e) || e.role!=='jev') continue;
    const key=JSON.stringify([e.trial,e.round]);
    const group=groups.get(key) ?? {pending:[] as Request[]};
    if (e.kind==='request') group.pending.push(e);
    if (e.kind==='assessment') group.assessment=e;
    groups.set(key,group);
  }
  for (const {pending,assessment} of groups.values()) {
    const first=pending[0];
    const input=first?.request as {state?:Packet['state']};
    const sample=plan.trials.find(t=>t.id===first?.trial)?.sample;
    if (!sample || !input?.state) throw Error('Missing classifier input');
    const interrupted=Symbol();
    const mismatch=Error('Classifier questions changed; use the recorded adapter revision');
    const replay=makeJevJudge({
      findOfType:()=>({}),
      classify:async (_:unknown,request:unknown)=>{
        const next=pending.shift();
        if (!next) throw interrupted;
        if (!isDeepStrictEqual(next.request,request)) throw mismatch;
        const reply=responses.get(next.call);
        if (!reply?.stopped) throw interrupted;
        return {answers:reply.output,stopReason:'stop'};
      }
    } as unknown as Parameters<typeof makeJevJudge>[0],plan.settings?.feedbackVersion===feedbackVersion);
    try {
      const result=await replay(input.state,plan.samples[sample].rules);
      if (pending.length || assessment && !isDeepStrictEqual(result,assessment.judgment))
        throw Error('Classifier assessment mismatch');
    } catch (error) {
      if (error===interrupted && !assessment && !pending.length) continue;
      if (error===interrupted) throw Error('Incomplete classifier evidence');
      const last=events.at(-1);
      const failed = last?.kind==='failure' && last.reason==='workflow-error';
      const stoppedAfterReply = !sealed && last?.kind==='response' &&
        last.role==='jev' && last.round===first.round;
      if (error!==mismatch && !assessment && !pending.length && last?.trial===first.trial &&
          (failed || stoppedAfterReply)) continue;
      throw error;
    }
  }
}

function corroborate(result:ResultEvent, responses:ResponseEvent[], packet:Packet, structured:boolean) {
  const output=responses[0].output;
  if (result.kind==='assessment' && result.role==='jev') {
    const answers=output as Record<string,{choice:string}>;
    const selected=packet.rules.filter(r=>answers[r.id]?.choice!=='clear').map(r=>r.id);
    if (!packet.rules.every(r=>answers[r.id]?.choice) || responses.length!==(selected.length ? 2 : 1))
      throw Error('Incomplete classifier evidence');
    if ('incomplete' in result.judgment) {
      if (!selected.length) throw Error('Classifier assessment mismatch');
      return;
    }
    const found=result.judgment.verdict==='PASSED' ? [] :
      [...new Set(result.judgment.findings.map(f=>f.requirement.split(' ')[0]))];
    if (!isDeepStrictEqual(selected.sort(),found.sort()) || selected.some(id=>answers[id].choice==='blocked'))
      throw Error('Classifier assessment mismatch');
    return;
  }
  if (!Array.isArray(output)) throw Error('Missing model text');
  const text=output.filter(p=>p.type==='text').map(p=>p.text).join('');
  if (result.kind!=='assessment') {
    if (text!==result.artifact) throw Error('Document differs from model output');
    return;
  }
  const parsed=JSON.parse(text);
  for (const finding of parsed.findings ?? []) {
    const rule=packet.rules.find(r=>r.id===finding.requirement);
    if (rule) finding.requirement=rule.id+' '+rule.text;
    else if (!structured) throw Error('Unknown review requirement');
  }
  if (!isDeepStrictEqual(parsed,result.judgment)) throw Error('Reasoning assessment mismatch');
}

export function validateProtocol(settings:FrozenStudy['settings'],events:Event[]) {
  if (settings?.feedbackVersion!==undefined) {
    if (settings.feedbackVersion!==feedbackVersion) throw Error('Unknown feedback protocol');
  } else if (events.some(e=>e.kind==='assessment' && 'findings' in e.judgment && e.judgment.findings.some(f=>'edit' in f))) {
    throw Error('Missing feedback protocol');
  }
}

export async function verifyFixed(plan: Plan & Pick<FrozenStudy,'settings'|'configuration'> & {fixedRepairPolicy?: string}, events:Event[]) {
  if (plan.settings?.feedbackVersion!==feedbackVersion) throw Error('Unknown feedback protocol');
  if (plan.fixedRepairPolicy!==undefined && plan.fixedRepairPolicy!==fixedRepairPolicy)
    throw Error('Unknown fixed repair policy');
  const archive:Archive = {events, sealed:false, fingerprint:'',
    plan:{...plan,format:'decision-study-1',author:'',reviewer:'',generate:[],specHash:'',maxCalls:Number.MAX_SAFE_INTEGER}};
  await replayClassifications(archive);
  reconstruct(archive,plan.fixedRepairPolicy===undefined);
}

export function reconstruct({plan,events,sealed}:Archive, legacyFixed=false) {
  const packets = structuredClone(plan.samples);
  const current = new Map(plan.trials.map(t=>[t.id,structuredClone(packets[t.sample])]));
  const reviews = new Map<string,unknown>();
  const ends = new Set<string>();
  const ids = new Set([...plan.trials.map(t=>t.id),...plan.generate]);
  const order = [...new Set(plan.trials.flatMap(t=>plan.generate.includes(t.sample)?[t.sample,t.id]:[t.id]))];
  const seen = new Set<number>();
  const completed = new Map<string,ResponseEvent[]>();
  const stage = (trial:string,round:number,role:string) => JSON.stringify([trial,round,role]);
  const awaiting = new Map<number,Extract<Event,{kind:'request'}>>();
  let failedCall: string | undefined;
  let halted = false;
  for (const e of events) {
    if (!['start','end','request','response','assessment','generated','revision','failure'].includes(e.kind))
      throw Error('Unknown journal event');
    if (halted || failedCall && (e.kind!=='failure' || e.trial!==failedCall)) throw Error('Unexpected work after failure');
    if (e.kind==='failure') {
      halted=true;
      if (plan.generate.includes(e.trial)) {
        const elapsed=events.filter((r):r is ResponseEvent=>r.kind==='response' && r.trial===e.trial)
          .reduce((ms,r)=>ms+r.ms,0);
        if (e.reason!=='generation-error' || e.ms+0.001<elapsed) throw Error('Invalid generation failure');
      } else if (e.reason!=='workflow-error') throw Error('Invalid workflow failure');
    }
    if (e.kind!=='request' && e.kind!=='start' && (!Number.isFinite(e.ms) || e.ms<0))
      throw Error('Invalid elapsed time');
    if (e.kind==='response' && e.usage!=null) {
      if (typeof e.usage!=='object' || Array.isArray(e.usage)) throw Error('Invalid usage container');
      for (const key of ['input','output','cacheRead','cacheWrite'] as const) {
        const n=e.usage[key];
        if (n!=null && (!Number.isFinite(n) || n<0)) throw Error('Invalid call usage');
      }
    }
    if (e.trial!==order[ends.size] || !ids.has(e.trial) || ends.has(e.trial))
      throw Error('Invalid event sequence: expected '+order[ends.size]);
    if (e.kind==='request') {
      const packet=current.get(e.trial) ?? packets[e.trial];
      if (!current.has(e.trial) && (e.role!=='author'||e.round!==-1)) throw Error('Unexpected generation request');
      validateRequest(e,packet,reviews.get(e.trial),plan.settings);
      if (plan.configuration) {
        const expected=plan.configuration[e.role];
        const settings=e.settings as {provider:string;reasoning:string|null;maxRetries:number};
        if (!expected || e.model!==expected.model || settings?.provider!==expected.provider ||
            settings.reasoning!==(expected.reasoning ?? null) || settings.maxRetries!==expected.maxRetries)
          throw Error('Model or settings differ from plan');
      }
      if (seen.has(e.call)) throw Error('Repeated request');
      seen.add(e.call);
      awaiting.set(e.call,e);
    }
    if (e.kind==='response') {
      if (typeof e.stopped!=='boolean' || e.reason!==undefined && e.stopped!==(e.reason==='stop') ||
          plan.configuration && !e.reason) throw Error('Contradictory or missing response termination');
      const request = awaiting.get(e.call);
      if (!request || e.trial!==request.trial || e.role!==request.role || e.round!==request.round) throw Error('Unmatched response');
      awaiting.delete(e.call);
      if (!e.stopped) failedCall=e.trial;
      if (e.stopped) {
        const key = stage(e.trial,e.round,e.role);
        completed.set(key,[...completed.get(key) ?? [],e]);
      }
    }
    if (e.kind==='assessment'||e.kind==='revision'||e.kind==='generated') {
      const key = e.kind==='generated' ? stage(e.trial,-1,'author') : stage(e.trial,e.round,e.role);
      const responses=completed.get(key);
      if (!responses || responses.length > (e.kind==='assessment' && e.role==='jev' ? 2 : 1))
        throw Error('Missing or unexpected calls for '+key);
      if (e.ms+0.001 < responses.reduce((n,r)=>n+r.ms,0)) throw Error('Stage shorter than recorded calls');
      if (plan.configuration) corroborate(e,responses,current.get(e.trial) ?? packets[e.trial],plan.settings?.feedbackVersion===feedbackVersion);
      completed.delete(key);
    }
    if (e.kind==='assessment' && e.blocked!==undefined && (!e.governing || !('findings' in e.judgment)))
      throw Error('Hold without a governing rejection');
    if (e.kind==='assessment' && e.governing) {
      const packet=current.get(e.trial)!;
      if (plan.settings?.feedbackVersion===feedbackVersion && 'findings' in e.judgment) {
        const expected=(legacyFixed ? legacyFixedHold(packet,e.judgment) : undefined)
          ?? repairBlocker(e.judgment,packet.rules,packet.state.artifact);
        if (expected!==e.blocked) throw Error('Contradictory structured repair authorization');
      }
      reviews.set(e.trial,e.judgment);
    }
    if (e.kind==='revision') current.get(e.trial)!.state.artifact=e.artifact;
    if (e.kind==='generated') {
      for (const t of plan.trials) if (t.sample===e.trial) current.get(t.id)!.state.artifact=e.artifact;
      if (!plan.generate.includes(e.trial) || !e.artifact.trim()) throw Error('Unexpected generation');
      packets[e.trial].state.artifact = e.artifact;
      ends.add(e.trial);
    }
    if (e.kind==='end') ends.add(e.trial);
  }
  if (seen.size>plan.maxCalls || (sealed && (awaiting.size || completed.size || ends.size!==ids.size)))
    throw Error('Invalid completion');
  for (const event of awaiting.values()) if (ends.has(event.trial)) throw Error('Completion with pending request');
  for (const t of plan.trials) {
    const trail = events.filter(e=>e.trial===t.id);
    const initial = packets[t.sample].state.artifact;
    if (trail.length && !initial) throw Error('Trial lacks its input');
    validatePath(t.workflow,trail,plan.limit,initial);
  }
  const rows = report({...plan,samples:packets},events,()=>null);
  return rows.map(row=>{
    const initial = packets[row.sample];
    const final = structuredClone(initial);
    for (const event of events) if (event.trial===row.id && event.kind==='revision') final.state.artifact=event.artifact;
    return {row, initial, final, closed:ends.has(row.id)};
  });
}

function documents(archive:Archive) {
  if (!archive.sealed) throw Error('Run not sealed; inspect report before scoring');
  const map = new Map<string,Packet>();
  for (const {initial,final} of reconstruct(archive)) {
    map.set(identity(initial),initial);
    map.set(identity(final),final);
  }
  return map;
}

function labels(directory:string, archive:Archive, create:boolean) {
  const path = join(directory,'labels.json');
  const docs = documents(archive);
  if (create && !existsSync(path)) {
    const mapping = Object.fromEntries([...docs.keys()].map(key=>[randomUUID(),key]));
    writeFileSync(path,JSON.stringify(mapping),{flag:'wx',mode:0o600});
  }
  const entries = Object.entries<string>(JSON.parse(readFileSync(path,'utf8')));
  if (entries.length!==docs.size || new Set(entries.map(([,key])=>key)).size!==docs.size || entries.some(([,key])=>!docs.has(key)))
    throw Error('Invalid scoring map');
  return {docs,entries:entries.sort(([a],[b])=>a.localeCompare(b))};
}

export function blind(directory:string, archive:Archive) {
  const {docs,entries} = labels(directory,archive,true);
  return {run:archive.fingerprint,documents:entries.map(([id,key])=>({id,...docs.get(key)!.state})),
    sheet:{run:archive.fingerprint,mapping:digest(entries),scorer:'',ratings:entries.map(([id])=>({id,correct:null,reason:''}))}};
}

function validate(sheet:Sheet, directory:string, archive:Archive) {
  const {entries} = labels(directory,archive,false);
  if (sheet.mapping!==digest(entries)) throw Error('Scoring packet and document mapping differ');
  if (sheet.run!==archive.fingerprint || typeof sheet.scorer!=='string' || !sheet.scorer.trim() ||
      !Array.isArray(sheet.ratings) || sheet.ratings.length!==entries.length) throw Error('Wrong run, scorer or rating count');
  const remaining = new Map(entries);
  const scores = new Map<string,Rating>();
  for (const rating of sheet.ratings) {
    const key = remaining.get(rating.id);
    if (!key || typeof rating.correct!=='boolean' || typeof rating.reason!=='string' || !rating.reason.trim()) throw Error('Unknown, repeated or incomplete rating');
    remaining.delete(rating.id);
    scores.set(key,rating);
  }
  return scores;
}

export function score(directory:string, archive:Archive, submission:{documents:unknown;sheet:Sheet}) {
  const {sheet,documents} = submission;
  const {docs,entries}=labels(directory,archive,false);
  const expected=entries.map(([id,key])=>({id,...docs.get(key)!.state}));
  if (!isDeepStrictEqual(documents,expected)) throw Error('Submitted scoring documents differ from the frozen task or text');
  const scores = validate(sheet,directory,archive);
  writeFileSync(join(directory,'ratings.json'),JSON.stringify(sheet),{flag:'wx',mode:0o600});
  return {scored:scores.size};
}

export function analyze(directory:string, archive:Archive) {
  const path=join(directory,'ratings.json');
  const sheet=existsSync(path) ? JSON.parse(readFileSync(path,'utf8')) : null;
  const scores = sheet ? validate(sheet,directory,archive) : new Map<string,Rating>();
  const rating = (packet:Packet) => scores.get(identity(packet))?.correct ?? null;
  const trials = reconstruct(archive).map(({row,initial,final,closed})=>({
    ...row, initialCorrect:rating(initial), initialHash:initial.state.artifact ? digest(initial.state.artifact) : null,
    correctness:closed ? rating(final) : null, assessment:closed ? scores.get(identity(final)) ?? null : null,
    escalations:row.workflow==='hybrid'
      ? archive.events.filter(e=>e.trial===row.id && e.kind==='request' && e.role==='reasoning').length : 0,
  }));
  const generation = archive.plan.generate.map(sample=>{
    const events=archive.events.filter(e=>e.trial===sample);
    const response=events.find(e=>e.kind==='response');
    const output=events.find(e=>e.kind==='generated');
    const failure=events.find(e=>e.kind==='failure');
    return {sample, model:archive.plan.author, outcome:output?'generated':failure?.reason ?? (events.length?'interrupted':'not-started'),
      elapsedMs:output?.ms ?? failure?.ms ?? null, attempts:events.filter(e=>e.kind==='request').length,
      calls:response && response.reason!=='exception'?1:events.length?null:0,usage:response?.usage ?? null};
  });
  return {run:archive.fingerprint,sealed:archive.sealed,spec:archive.plan.specHash,scorer:sheet?.scorer ?? null,generation,trials};
}
