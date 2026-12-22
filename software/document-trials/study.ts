import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { decisionContract, isDecisionRecord } from '../artifact-review/review-path.mjs';
import { digest, runTrial } from './loop.ts';
import type { Packet, Trial, Roles, Stage, RecordEvent, Workflow } from './loop.ts';
import type { Plan } from './report.ts';

export type Study = Plan & {
  format: 'decision-study-1';
  specHash: string;
  generate: string[];
  author: string;
  reviewer: string;
  maxCalls: number;
};

function requireField(ok: unknown, message: string): asserts ok {
  if (!ok) throw new Error(message);
}

function object(value: unknown, keys?: string[]): asserts value is Record<string,unknown> {
  requireField(value && typeof value === 'object' && !Array.isArray(value), 'Expected a JSON object');
  if (keys) requireField(Object.keys(value).every(k => keys.includes(k)), 'Unexpected configuration field');
}

function text(s: unknown): s is string {
  return typeof s === 'string' && !!s.trim() && Buffer.byteLength(s) <= 65536;
}

function count(n: unknown, minimum: number): n is number {
  return typeof n === 'number' && Number.isSafeInteger(n) && n >= minimum;
}

export function configure(raw: unknown, spec: string): Study {
  object(raw,['spec','author','reviewer','workflows','repetitions','maxRepairs','companions','peers','cases']);
  const {author,reviewer,workflows,repetitions,maxRepairs:limit,companions,peers,cases} = raw;
  requireField(text(spec) && text(raw.spec), 'Missing or oversized spec');
  const contract = decisionContract(spec);
  requireField(contract.declarations.length && contract.declarations.every(r => /^R[1-9]\d*$/.test(r.id)), 'Expected numbered decision requirements');
  requireField(text(author) && text(reviewer) && [author,reviewer].every(m=>/^gpt-[\w.-]+$/.test(m)), 'Use Codex subscription model IDs');
  requireField(Array.isArray(workflows) && workflows.length && new Set(workflows).size === workflows.length &&
    workflows.every(w=>['jev','reasoning','hybrid'].includes(w)), 'Choose distinct jev, reasoning or hybrid workflows');
  requireField(count(repetitions,1) && count(limit,0) && Array.isArray(cases) && cases.length, 'Check cases, repetitions and repair limit');
  requireField(Number.isSafeInteger(cases.length*repetitions*workflows.length*(limit+1)*4), 'Unsafe run size');
  object(companions);
  object(peers);
  const inputs = contract.inputs.filter(name=>name!=='peers');
  requireField(inputs.every(k=>text(companions[k])) && Object.keys(companions).every(k=>inputs.includes(k)), 'Supply exactly the declared domain inputs');
  const peerApproval: Record<string,string> = {};
  const evidence = {...companions} as Record<string,string>;
  for (const [path,peer] of Object.entries(peers)) {
    requireField(contract.inputs.includes('peers') && isDecisionRecord(path), 'Invalid peer');
    object(peer,['text','approval']);
    requireField(text(peer.text) && text(peer.approval) && ['approved','draft','unknown'].includes(peer.approval), 'Invalid peer text or approval');
    peerApproval[path] = peer.approval;
    evidence[path] = peer.text;
  }
  const samples: Record<string,Packet> = {};
  const trials: Trial[] = [], generate: string[] = [];
  for (const [index,item] of cases.entries()) {
    object(item,['path','intent','facts','draft']);
    const {path,intent,facts,draft} = item;
    requireField(text(path) && isDecisionRecord(path) && !Object.hasOwn(peers,path), 'Expected a distinct numbered decision path');
    requireField(text(intent) && text(facts) && (draft === undefined || text(draft)), 'Supply intent, facts and optionally a nonblank draft');
    for (let r=0;r<repetitions;r++) {
      const sample = 'c'+(index+1)+'-r'+(r+1);
      if (draft === undefined) generate.push(sample);
      samples[sample] = {state:{path,spec,artifact:draft ?? '',companions:evidence,
        ...(contract.inputs.includes('peers') ? {peers:Object.keys(peers).sort()} : {}),
        context:{intent,facts,peerApproval}}, rules:contract.declarations as Packet['rules']};
      for (let j=0;j<workflows.length;j++) {
        const workflow: Workflow = workflows[(index+r+j)%workflows.length];
        trials.push({sample,workflow,id:sample+'-'+workflow});
      }
    }
  }
  const maxCalls = trials.reduce((total,t)=> total + (limit+1)*({jev:2,reasoning:1,hybrid:3}[t.workflow])+limit,generate.length);
  return {format:'decision-study-1',samples,trials,generate,author,reviewer,specHash:digest(spec),limit,maxCalls};
}

export function loadStudy(file: string) {
  const config = JSON.parse(readFileSync(file,'utf8'));
  requireField(text(config.spec) && config.spec.endsWith('.md'), 'Set spec to a Markdown path relative to the configuration');
  return configure(config,readFileSync(resolve(dirname(file),config.spec),'utf8'));
}

export async function conduct(study: Study, roles: Roles, generate: (s:Stage, state:Packet['state'])=>Promise<string>, record: RecordEvent) {
  const packets = structuredClone(study.samples);
  for (const t of study.trials) {
    const packet = packets[t.sample];
    if (!packet.state.artifact) {
      const start = performance.now();
      try {
        const artifact = await generate({trial:t.sample,role:'author',round:-1}, structuredClone(packet.state));
        requireField(text(artifact), 'No usable generated draft');
        record({kind:'generated',trial:t.sample,artifact,ms:performance.now()-start});
        packet.state.artifact = artifact;
      } catch (error) {
        record({kind:'failure',trial:t.sample,reason:'generation-error',ms:performance.now()-start});
        throw error;
      }
    }
    await runTrial(t,packet,roles,record,study.limit);
  }
}
