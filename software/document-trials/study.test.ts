import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync, rmSync, appendFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { analyze, blind, readStudy, score, seal } from './archive.ts';
import { makeReasoningJudge } from '../artifact-review/reasoning-judge.ts';
import { makeJevJudge } from '../artifact-review/jev-judge.ts';
import { configure, conduct } from './study.ts';
import { digest } from './loop.ts';
import { publishable } from './tables.ts';
import { verify } from './verify.ts';
import type { Event, Packet, Stage } from './loop.ts';

const config = {
  spec:'study.md', author:'gpt-6.2-sol', reviewer:'gpt-6-luna', repetitions:1, maxRepairs:1,
  workflows:['jev','reasoning','hybrid'], companions:{}, peers:{},
  cases:[{path:'decisions/1111-test.md',intent:'Preserve SECRET intent',facts:'Private facts'}],
};
const spec='# Spec\n## Requirements\n- [R1] Explain why.';
const message=(content:unknown)=>({messages:[{role:'user',content:JSON.stringify(content)}]});
const start=()=>configure(config,spec);
const pass={verdict:'PASSED'};
const fail={verdict:'FAILED' as const,findings:[{requirement:'R1',evidence:'None',change:'Explain why.',edit:{operation:'add' as const,target:'new'}}]};
const fixture=(t: import('node:test').TestContext)=>{
  const dir=mkdtempSync(join(tmpdir(),'commission-'));
  t.after(()=>rmSync(dir,{force:true,recursive:true}));
  const plan=start();
  writeFileSync(join(dir,'plan.json'),JSON.stringify(plan));
  writeFileSync(join(dir,'plan.sha256'),digest(plan));
  const log=join(dir,'events.jsonl');
  writeFileSync(log,'');
  const record=(e:Event)=>appendFileSync(log,JSON.stringify(e)+'\n');
  return {dir,plan,log,record};
};

test('changing spec, bounds, tasks and workflow order does not require code edits',()=>{
  const edited=configure({...config,repetitions:2,maxRepairs:0,workflows:['hybrid','reasoning'],
    cases:[{...config.cases[0],draft:'Supplied draft'}]},spec.replace('why','how'));
  assert.equal(edited.samples['c1-r2'].rules[0].text,'Explain how.');
  assert.deepEqual(edited.trials.map(t=>t.workflow),['hybrid','reasoning','reasoning','hybrid']);
  assert.equal(edited.maxCalls,8);
  assert.equal(edited.generate.length,0);
  assert.throws(()=>configure({...config,answer:'PASS'},spec));
  assert.throws(()=>configure({...config,workflows:['bad']},spec));
  assert.throws(()=>configure({...config,repetitions:0},spec));
  assert.throws(()=>configure({...config,cases:[{...config.cases[0],expected:'FAILED'}]},spec));
  assert.throws(()=>configure(config,spec+'\n- input: domain/glossary.md'));
});

test('a supplied draft with Jev alone and zero repairs never requests a Codex login',async t=>{
  const {ModelRegistry}=await import('@earendil-works/pi-coding-agent');
  const {liveRoles}=await import('./models.ts');
  t.mock.method(ModelRegistry.prototype,'find',()=>assert.fail('unexpected Codex lookup'));
  t.mock.method(ModelRegistry.prototype,'isUsingOAuth',()=>assert.fail('unexpected OAuth check'));
  t.mock.method(ModelRegistry.prototype,'getAvailableOfType',async()=>[{id:'jev-latest'}]);
  const {generate}=await liveRoles(()=>assert.fail('unexpected model call'),
    {author:'unused',reviewer:'unused',jev:true,reasoning:false,writes:false});
  await assert.rejects(generate({trial:'test',role:'author',round:-1},{}),/unavailable/);
});

test('the initial draft is shared, the author sees the governing findings and rechecks are fresh',async()=>{
  const study=start();
  const events:Event[]=[];
  const originals:Packet[]=[];
  await conduct(study,{
    async assess(stage,packet) {
      if(stage.round===0) originals.push(packet);
      assert.equal(packet.state.context?.intent,config.cases[0].intent);
      assert.equal(packet.state.spec,spec);
      assert.ok(!('review' in packet.state));
      return stage.round===0 && stage.role==='jev'?fail:pass;
    },
    async revise(stage,packet,review) {
      assert.equal(stage.trial,'c1-r1-jev');
      assert.deepEqual(review,fail);
      assert.equal(packet.state.artifact,'new');
      return 'fixed';
    },
  },async (_,state)=>{
    assert.equal(state.artifact,'');
    assert.equal(state.spec,spec);
    return 'new';
  },e=>events.push(e));
  assert.equal(events.filter(e=>e.kind==='generated').length,1);
  assert.equal(originals.length,4);
  for(const x of originals) assert.deepEqual(x,originals[0]);
  assert.equal(events.filter(e=>e.kind==='revision').length,1);
  assert.equal(study.samples['c1-r1'].state.artifact,'');
});

test('an unknown ID in the reasoning adapter holds the full batch without stopping later arms',async()=>{
  const plan=configure({...config,workflows:['reasoning','jev'],cases:[{...config.cases[0],draft:'draft'}]},spec);
  const finding={evidence:'Missing',change:'Add the reason',edit:{operation:'add',target:'draft'}};
  const result={verdict:'FAILED',findings:[{...finding,requirement:'R1'},{...finding,requirement:'R999'}]};
  const registry={
    find:()=>({}),isUsingOAuth:()=>true,streamSimple:()=>({result:async()=>({
      stopReason:'stop',content:[{type:'text',text:JSON.stringify(result)}],
    })}),
  } as unknown as Parameters<typeof makeReasoningJudge>[0];
  const events:Event[]=[];
  await conduct(plan,{
    async assess(stage,{state,rules}){
      if(stage.role==='jev') return pass;
      return makeReasoningJudge(registry,'test',true)(state,rules);
    },
    async revise(){throw Error('unexpected author call');},
  },async()=>{throw Error('unexpected generation');},e=>events.push(e));
  const held=events.find(e=>e.kind==='assessment');
  assert.ok(held && 'findings' in held.judgment);
  assert.equal(held.judgment.findings.length,2);
  assert.match(held.blocked!,/R999/);
  assert.deepEqual(events.filter(e=>e.kind==='end').map(e=>e.outcome),['incomplete','accepted']);
  const {state,rules}=plan.samples['c1-r1'];
  await assert.rejects(makeReasoningJudge(registry,'test')(state,rules),/Malformed assessment/);
});

test('a broken generation keeps the attempt separate from unstarted reviewers',async t=>{
  const {dir,record,log}=fixture(t);
  record({kind:'request',trial:'c1-r1',call:1,round:-1,role:'author',model:'A',request:message({state:start().samples['c1-r1'].state})});
  appendFileSync(log,'{"kind":');
  const archive=await readStudy(dir);
  const out=analyze(dir,archive);
  assert.equal(out.generation[0].outcome,'interrupted');
  assert.equal(out.generation[0].calls,null);
  assert.ok(out.trials.every(r=>r.outcome==='not-started'));
  assert.throws(()=>blind(dir,archive));
  const dest=join(dir,'out');
  publishable(dest,archive,out);
  const verified=verify(dest);
  assert.equal(verified.sealed,false);
  assert.equal(verified.usage[0].calls,null);
  assert.equal(verified.usage[0].input,null);
  assert.ok(verified.workflows.every(s=>s.meanMs===null));
});

test('failed generation is measured, not allowed to take less time than its call',async t=>{
  const {dir,record,plan}=fixture(t);
  const stage={trial:'c1-r1',round:-1,role:'author' as const};
  record({...stage,kind:'request',model:'author',call:1,request:message({state:plan.samples['c1-r1'].state})});
  record({...stage,kind:'response',call:1,ms:10,usage:null,output:null,reason:'error',stopped:false});
  record({kind:'failure',trial:'c1-r1',ms:11,reason:'generation-error'});
  const archive=await readStudy(dir);
  const data=analyze(dir,archive);
  assert.equal(data.generation[0].outcome,'generation-error');
  const dest=join(dir,'partial');
  publishable(dest,archive,data);
  assert.equal(verify(dest).sealed,false);
  const last=archive.events.at(-1)!;
  if (last.kind!=='failure') assert.fail('no failure');
  last.ms=0;
  assert.throws(()=>analyze(dir,archive),/generation failure/);
});

test('replay cannot turn an end marker alone into an acceptance',async t=>{
  const {dir,record}=fixture(t);
  record({trial:'c1-r1-jev',kind:'end',outcome:'accepted',ms:5});
  const archive=await readStudy(dir);
  assert.throws(()=>analyze(dir,archive),/sequence|input|start/);
});

test('a reasoning finding cannot silently fall back to the text-only protocol',async t=>{
  const {dir,log}=fixture(t);
  const recordOnly=configure({...config,cases:[{...config.cases[0],draft:'draft'}],workflows:['reasoning']},spec);
  writeFileSync(join(dir,'plan.json'),JSON.stringify(recordOnly));
  writeFileSync(join(dir,'plan.sha256'),digest(recordOnly));
  writeFileSync(log,JSON.stringify({kind:'assessment',role:'reasoning',judgment:fail})+'\n');
  await assert.rejects(readStudy(dir),/Missing feedback protocol/);
});

test('generation without its call and an interrupted escalation cannot appear complete',async t=>{
  const {dir,plan,record,log}=fixture(t);
  plan.trials.reverse();
  writeFileSync(join(dir,'plan.json'),JSON.stringify(plan));
  writeFileSync(join(dir,'plan.sha256'),digest(plan));
  const generated: Event={kind:'generated',trial:'c1-r1',artifact:'draft',ms:1};
  record(generated);
  await assert.rejects(seal(dir),/Missing or unexpected calls/);
  writeFileSync(log,'');
  const generation={trial:'c1-r1',role:'author' as const,round:-1};
  record({...generation,kind:'request',call:1,model:'author',request:message({state:plan.samples['c1-r1'].state})});
  record({...generation,kind:'response',call:1,ms:1,stopped:true,output:'draft',usage:null});
  record(generated);
  const initial=structuredClone(plan.samples['c1-r1']);
  initial.state.artifact='draft';
  const packetHash=digest(initial);
  const trial='c1-r1-hybrid';
  record({trial,kind:'start',packetHash});
  const stage={trial,role:'jev' as const,round:0};
  record({...stage,kind:'request',call:2,model:'classifier',request:{state:initial.state}});
  record({...stage,kind:'response',call:2,ms:1,stopped:true,output:fail,usage:null});
  const legacyFailure={verdict:'FAILED' as const,findings:[{requirement:'R1',evidence:'None',change:'Explain why.'}]};
  record({...stage,kind:'assessment',judgment:legacyFailure,governing:false,ms:2,packetHash});
  record({...stage,kind:'request',role:'reasoning',call:3,model:'small',request:message(initial.state)});
  const archive=await readStudy(dir);
  const data=analyze(dir,archive);
  const last=data.trials.find(t=>t.workflow==='hybrid')!;
  assert.equal(last.escalations,1);
  assert.equal(last.calls,null);
  assert.equal(last.outcome,'interrupted');
  const dest=join(dir,'partial');
  publishable(dest,archive,data);
  assert.equal(verify(dest).workflows.find(w=>w.workflow==='hybrid')!.escalations,1);
  const generationFile=join(dest,'generations.csv');
  const table=readFileSync(generationFile,'utf8');
  const short=structuredClone(archive);
  const stageResult=short.events.find(e=>e.kind==='generated')!;
  stageResult.ms=0;
  assert.throws(()=>analyze(dir,short),/shorter/);
  writeFileSync(generationFile,table.trimEnd().replace(/,1$/,',0')+'\n');
  assert.throws(()=>verify(dest),/shorter/);
  writeFileSync(generationFile,table.trimEnd().replace(/,1$/,',invalid')+'\n');
  assert.throws(()=>verify(dest),/measurement/);
  const impossible=structuredClone(archive);
  const extra=structuredClone(impossible.events.slice(4,6));
  for (const e of extra) {
    if (e.kind==='request'||e.kind==='response') e.call=4;
    if (e.kind==='response') {e.stopped=false; e.reason='error';}
  }
  impossible.events.splice(4,0,...extra);
  assert.throws(()=>analyze(dir,impossible),/after failure/);
  const unknownEvent=structuredClone(archive);
  Object.assign(unknownEvent.events[1],{kind:'responze'});
  assert.throws(()=>analyze(dir,unknownEvent),/Unknown journal event/);
  const badTime=structuredClone(archive);
  const response=badTime.events.find(e=>e.kind==='response')!;
  for (const malformed of ['invalid',false,[]]) {
    Reflect.set(response,'usage',malformed);
    assert.throws(()=>analyze(dir,badTime),/usage container/);
  }
  response.usage=null;
  assert.equal(analyze(dir,badTime).generation[0].usage,null);
  response.reason='exception';
  assert.throws(()=>analyze(dir,badTime),/termination/);
  response.reason='stop';
  response.ms=-1;
  assert.throws(()=>analyze(dir,badTime),/elapsed time/);
  Reflect.deleteProperty(response,'ms');
  assert.throws(()=>analyze(dir,badTime),/elapsed time/);
  const request=archive.events.at(-1)!;
  if (request.kind!=='request') assert.fail('expected escalation');
  request.request=message({...initial.state,context:{facts:'Different'}});
  assert.throws(()=>analyze(dir,archive),/evidence changed/);
});

test('an unusable completed response is a workflow failure, not a process interruption',async t=>{
  const {dir,record}=fixture(t);
  const plan=configure({...config,cases:[{...config.cases[0],draft:'draft'}]},spec);
  writeFileSync(join(dir,'plan.json'),JSON.stringify(plan));
  writeFileSync(join(dir,'plan.sha256'),digest(plan));
  await assert.rejects(conduct(plan,{
    async assess(stage) {
      record({...stage,kind:'request',model:'test',call:1,request:{state:plan.samples['c1-r1'].state}});
      record({...stage,kind:'response',call:1,stopped:true,output:'PRIVATE malformed',usage:null,ms:0});
      throw Error('Malformed review');
    },
    async revise(){throw Error('unexpected');},
  },async()=>{throw Error('unexpected generation');},record),/Malformed/);
  const archive=await readStudy(dir);
  const data=analyze(dir,archive);
  assert.deepEqual(data.trials.map(r=>r.outcome),['workflow-error','not-started','not-started']);
  const dest=join(dir,'partial');
  publishable(dest,archive,data);
  assert.match(readFileSync(join(dest,'trials.csv'),'utf8'),/workflow-error/);
  assert.doesNotMatch(readFileSync(join(dest,'calls.csv'),'utf8'),/PRIVATE/);
  assert.equal(verify(dest).sealed,false);
});

test('a swapped blind mapping cannot reassign scores even if all document hashes remain',async t=>{
  const {dir,record}=fixture(t);
  const study=configure({...config,cases:['one','two'].map(draft=>({...config.cases[0],draft})),workflows:['jev']},spec);
  writeFileSync(join(dir,'plan.json'),JSON.stringify(study));
  writeFileSync(join(dir,'plan.sha256'),digest(study));
  let call=0;
  await conduct(study,{async assess(stage,{state}){
    record({...stage,kind:'request',model:'jev',request:{state},call:++call});
    record({...stage,kind:'response',call,ms:0,stopped:true,usage:null,output:null});
    return pass;
  },async revise(){throw Error('unexpected');}},async()=>{throw Error('unexpected');},record);
  await seal(dir);
  const archive=await readStudy(dir);
  const packet=blind(dir,archive);
  const keyFile=join(dir,'labels.json');
  const labels=JSON.parse(readFileSync(keyFile,'utf8'));
  const [a,b]=Object.keys(labels);
  [labels[a],labels[b]]=[labels[b],labels[a]];
  writeFileSync(keyFile,JSON.stringify(labels));
  const ratings=packet.documents.map(({id},i)=>({id,correct:i===0,reason:'test'}));
  assert.throws(()=>score(dir,archive,{...packet,sheet:{...packet.sheet,scorer:'reader',ratings}}),/documents|mapping/);
  assert.throws(()=>readFileSync(join(dir,'ratings.json')),/ENOENT/);
});

test('a Jev rejection must replay from both recorded answers before sealing',async t=>{
  const {dir,record,log}=fixture(t);
  const model='jev-latest';
  const settings={provider:'typesafe',reasoning:null,maxRetries:0};
  const plan={...configure({...config,cases:[{...config.cases[0],draft:'Status: Active'}],
    workflows:['jev'],maxRepairs:0},'# Test\n## Requirements\n- [R1] Remove status.'),
    settings:{feedbackVersion:'decision-edits-v1'},configuration:{jev:{...settings,model}}};
  writeFileSync(join(dir,'plan.json'),JSON.stringify(plan));
  writeFileSync(join(dir,'plan.sha256'),digest(plan));
  let call=0;
  await conduct(plan,{
    async assess(stage,packet){
      const judge=makeJevJudge({
        findOfType:()=>({}),
        classify:async (_:unknown,request:unknown)=>{
          record({...stage,kind:'request',model,request,settings,call:++call});
          const vote=(choice:string)=>({type:'choice',choice,confidence:1,probabilities:{[choice]:1}});
          const answers=call===1 ? {R1:vote('L1')} :
            {R1S0:vote('no'),R1S1:vote('yes'),R1action0:vote('insufficient'),R1action1:vote('remove'),R1focus:vote('none')};
          record({...stage,kind:'response',call,ms:0,usage:null,stopped:true,reason:'stop',output:answers});
          return {stopReason:'stop',answers};
        },
      } as unknown as Parameters<typeof makeJevJudge>[0],true);
      return judge(packet.state,packet.rules);
    },
    async revise(){throw Error('unexpected repair');},
  },async()=>{throw Error('unexpected generation');},record);
  const archive=await readStudy(dir);
  const assessment=archive.events.find(e=>e.kind==='assessment');
  assert.ok(assessment && 'findings' in assessment.judgment);
  assert.deepEqual(assessment.judgment.findings[0].edit,{operation:'remove',target:'Status: Active'});
  assert.equal(analyze(dir,archive).trials[0].outcome,'non-convergent');
  const incorrectTime=structuredClone(archive);
  const terminal=incorrectTime.events.at(-1)!;
  if (terminal.kind!=='end') assert.fail('no terminal event');
  terminal.ms=0;
  assert.throws(()=>analyze(dir,incorrectTime),/duration shorter/);
  const prefix=archive.events.slice(0,2);
  writeFileSync(log,prefix.map(e=>JSON.stringify(e)+'\n').join(''));
  assert.equal(analyze(dir,await readStudy(dir)).trials[0].outcome,'interrupted');
  const bad=structuredClone(prefix);
  const req=bad[1];
  if (req.kind!=='request') assert.fail('expected a classifier request');
  Reflect.deleteProperty(req.request as object,'questions');
  writeFileSync(log,bad.map(e=>JSON.stringify(e)+'\n').join(''));
  await assert.rejects(readStudy(dir),/questions changed/);
  const response=archive.events.find(e=>e.kind==='response' && e.call===2)!;
  if (response.kind!=='response') assert.fail('missing follow-up');
  response.output={};
  writeFileSync(log,archive.events.map(e=>JSON.stringify(e)+'\n').join(''));
  await assert.rejects(seal(dir),/Invalid subject response/);
  const failed=archive.events.filter(e=>e.kind!=='assessment' && e.kind!=='end');
  const interruptedPlan={...plan,trials:[...plan.trials,{...plan.trials[0],id:'later'}],maxCalls:plan.maxCalls*2};
  writeFileSync(join(dir,'plan.json'),JSON.stringify(interruptedPlan));
  writeFileSync(join(dir,'plan.sha256'),digest(interruptedPlan));
  response.usage={input:17};
  writeFileSync(log,failed.map(e=>JSON.stringify(e)+'\n').join(''));
  const interrupted=await readStudy(dir);
  const recovered=analyze(dir,interrupted);
  assert.deepEqual(recovered.trials.map(t=>t.outcome),['interrupted','not-started']);
  assert.deepEqual(recovered.trials[0].routes,[]);
  assert.equal(recovered.trials[0].calls,2);
  const interruptedExport=join(dir,'interrupted');
  publishable(interruptedExport,interrupted,recovered);
  assert.equal(verify(interruptedExport).usage[0].calls,2);
  assert.match(readFileSync(join(interruptedExport,'calls.csv'),'utf8'),/,17,/);
  await assert.rejects(seal(dir),/Invalid completion/);

  failed.push({kind:'failure',trial:response.trial,reason:'workflow-error',ms:10});
  writeFileSync(log,failed.map(e=>JSON.stringify(e)+'\n').join(''));
  const partial=await readStudy(dir);
  const data=analyze(dir,partial);
  assert.equal(data.trials[0].outcome,'workflow-error');
  assert.equal(data.trials[0].calls,2);
  const dest=join(dir,'failed');
  publishable(dest,partial,data);
  assert.equal(verify(dest).usage[0].calls,2);
  const wrong=failed.find(e=>e.kind==='request' && e.call===2);
  if (wrong?.kind!=='request') assert.fail('missing classifier request');
  Reflect.deleteProperty(wrong.request as object,'questions');
  writeFileSync(log,failed.map(e=>JSON.stringify(e)+'\n').join(''));
  await assert.rejects(readStudy(dir),/questions changed/);
});

test('a correct draft can be rejected until exhaustion without becoming an accepted result',async t=>{
  const {dir,record}=fixture(t);
  const study={...configure({...config,cases:[{...config.cases[0],draft:'correct'}],workflows:['jev'],maxRepairs:0},spec),
    settings:{feedbackVersion:'decision-edits-v1'}};
  writeFileSync(join(dir,'plan.json'),JSON.stringify(study));
  writeFileSync(join(dir,'plan.sha256'),digest(study));
  await conduct(study,{async assess(stage,{state}){
    record({...stage,kind:'request',model:'jev',request:{state},call:1});
    record({...stage,kind:'response',call:1,ms:0,stopped:true,usage:null,output:fail});
    return {...fail,findings:[{...fail.findings[0],edit:{operation:'replace' as const,target:'correct'}}]};
  },async revise(){throw Error('unexpected repair');}},async()=>{throw Error('unexpected generation');},record);
  await seal(dir);
  const archive=await readStudy(dir);
  const packet=blind(dir,archive);
  score(dir,archive,{...packet,sheet:{...packet.sheet,scorer:'reader',ratings:[{id:packet.sheet.ratings[0].id,correct:true,reason:'Complete'}]}});
  const dest=join(dir,'tables');
  publishable(dest,archive,analyze(dir,archive));
  const [w]=verify(dest).workflows;
  assert.equal(w.correct,1);
  assert.equal(w.unscored,0);
  assert.equal(w.accepted,0);
  assert.equal(w.correctAcceptances,0);
});

test('offline blind handoff, false acceptance, refusal of bad imports, safe reproducible tables',async t=>{
  const {dir,record,log,plan}=fixture(t);
  let counter=0;
  const measure=(stage:Stage,request:unknown) => {
    const call=++counter;
    record({...stage,kind:'request',call,model:'example',request});
    record({...stage,kind:'response',call,usage:{input:2},ms:0,stopped:true,output:'SECRET'});
  };
  await conduct(plan,{
    async assess(stage,packet){measure(stage,stage.role==='jev'?{state:packet.state}:message(packet.state));return pass;},
    async revise(){throw Error('unexpected');},
  },async (stage,state)=>{measure(stage,message({state}));return 'SECRET draft';},record);
  const intact=readFileSync(log,'utf8');
  appendFileSync(log,'{"kind":');
  await assert.rejects(seal(dir),/torn/);
  writeFileSync(log,intact);
  await seal(dir);
  const a=await readStudy(dir);
  const packet=blind(dir,a);
  assert.deepEqual(blind(dir,a),packet);
  assert.equal(packet.documents.length,1);
  assert.doesNotMatch(JSON.stringify(packet),/workflow|verdict|gpt-6|hybrid|jev|c1-r1/);
  const prefix=structuredClone(a);
  prefix.sealed=false;
  prefix.events=prefix.events.filter(e=>e.trial!=='c1-r1-hybrid');
  assert.equal(analyze(dir,prefix).trials.at(-1)!.outcome,'not-started');
  const missingMiddle=structuredClone(a);
  missingMiddle.sealed=false;
  missingMiddle.events=missingMiddle.events.filter(e=>e.trial!=='c1-r1-reasoning');
  assert.throws(()=>analyze(dir,missingMiddle),/sequence/);
  const before=analyze(dir,a);
  assert.equal(before.trials[0].correctness,null);
  const sheet={run:packet.run,mapping:packet.sheet.mapping,scorer:'SECRET reviewer',ratings:[{id:packet.documents[0].id,correct:false,reason:'SECRET'}]};
  for (const invalid of [{...sheet,run:'wrong'},{...sheet,ratings:[]},{...sheet,ratings:[...sheet.ratings,...sheet.ratings]},
    {...sheet,ratings:[{...sheet.ratings[0],id:'incorrect'}]}]) assert.throws(()=>score(dir,a,{...packet,sheet:invalid}));
  score(dir,a,{...packet,sheet});
  assert.throws(()=>score(dir,a,{...packet,sheet}));
  const data=analyze(dir,a);
  assert.equal(data.trials[0].outcome,'accepted');
  assert.equal(data.trials[0].correctness,false);
  const dest=join(dir,'out');
  publishable(dest,a,data);
  assert.throws(()=>publishable(dest,a,data));
  const verified=verify(dest);
  assert.equal(verified.usage[0].input,8);
  assert.equal(verified.usage[0].output,null);
  assert.ok(verified.workflows.every(w=>w.falseAcceptances===1));
  for (const file of ['trials.csv','calls.csv','summary.json']) assert.doesNotMatch(readFileSync(join(dest,file),'utf8'),/SECRET/);
  const calls=join(dest,'calls.csv');
  const original=readFileSync(calls,'utf8');
  const rows=original.trimEnd().split('\n').map(s=>s.split(','));
  const index=rows[0].indexOf('input');
  rows[1][index]='';
  rows[2][index]='invalid';
  writeFileSync(calls,rows.map(r=>r.join(',')).join('\n'));
  assert.throws(()=>verify(dest),/Invalid measurement/);
  writeFileSync(calls,original);
  const summary=join(dest,'summary.json');
  writeFileSync(summary,readFileSync(summary,'utf8').replace('"falseAcceptances": 1','"falseAcceptances": 0'));
  assert.throws(()=>verify(dest));
  appendFileSync(log,'\n');
  await assert.rejects(readStudy(dir));
});
