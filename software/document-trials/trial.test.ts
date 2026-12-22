import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runTrial, trial } from './loop.ts';
import type { Event, Judgment, Packet, Roles, Workflow } from './loop.ts';
import { verifyFixed } from './archive.ts';
import { feedbackVersion } from '../artifact-review/feedback.ts';
import { readJournal, report } from './report.ts';
import { decisionChecks, decisionInputs } from './decisions.ts';

const pass = {verdict:'PASSED'} as const;
const fail: Judgment = {verdict:'FAILED', findings:[{requirement:'R1',evidence:'Absent',change:'Add it',edit:{operation:'add',target:'original'}}]};
const blocked = {incomplete:'Need clarification'};
const check = (_:string, s:string) => s;
const packet: Packet = {state:{artifact:'original',spec:'R1',path:'draft',companions:{}},
  rules:[{id:'R1',kind:'rule',text:'Supply the missing content'},{id:'R5',kind:'rule',text:'Explain the cost'}]};
const plan = (workflow:Workflow) => ({samples:{a:packet}, trials:[{id:'X',sample:'a',workflow}],limit:3});

async function simulate(workflow: Workflow, answers: Judgment[]) {
  const events: Event[] = [];
  const roles: Roles = {
    async assess(_, submitted) {
      assert.equal(submitted.state.spec,'R1');
      assert.equal('review' in submitted.state,false);
      const answer = answers.shift();
      assert.ok(answer);
      return answer;
    },
    async revise(stage, submitted, feedback) {
      assert.deepEqual(feedback,fail);
      assert.equal(submitted.state.spec,'R1');
      return 'original\nrevision '+stage.round;
    },
  };
  const p = plan(workflow);
  await trial(p.trials[0],packet,roles,e => events.push(e),p.limit);
  assert.equal(answers.length,0);
  return report(p,events,check)[0];
}

test('two starting texts, identical governing evidence, no key in the packet', async () => {
  const {samples:{first,second},trials} = await decisionInputs();
  assert.equal(trials.length,6);
  assert.match(String(first.state.context?.facts),/restore the export in an empty environment and retrieve a representative record before the original store may be retired/);
  assert.match(String(first.state.context?.facts),/Both conditions are binding/);
  assert.notEqual(first.state.artifact,second.state.artifact);
  assert.deepEqual(first,{...second,state:{...second.state,artifact:first.state.artifact}});
  assert.equal('expected' in first.state,false);
  assert.equal(decisionChecks(first.state.artifact,second.state.artifact).noStatus,false);
});

test('hybrid trusts a pass, defers a negative, and can overturn it without rework', async () => {
  assert.equal((await simulate('hybrid',[pass])).routes.length,1);
  const x = await simulate('hybrid',[fail,pass]);
  assert.deepEqual(x.routes.map(s=>s.governing),[false,true]);
  assert.equal(x.revisions,0);
});

test('hybrid resolves uncertainty and restarts the same workflow after repair', async () => {
  const x = await simulate('hybrid',[blocked, fail, pass]);
  assert.deepEqual(x.routes.map(s=>s.role),['jev','reasoning','jev']);
  assert.equal(x.checks,'original\nrevision 0');
  assert.equal(packet.state.artifact,'original');
});

test('rejecting without a correction does not authorize a repair', async () => {
  const contradictory: Judgment = {verdict:'FAILED', findings:[{
    requirement:'R2', evidence:'Heading', change:'No correction is needed; the heading is correct.',
  }]};
  const x = await simulate('reasoning',[contradictory]);
  assert.equal(x.outcome,'incomplete');
  assert.equal(x.revisions,0);
  assert.equal((await simulate('hybrid',[contradictory,pass])).outcome,'accepted');
  for (const change of ['Leave the current draft exactly as it stands.', 'The heading matches the filename.', 'Use the draft as-is.', 'Use the draft as‑is.', 'Use the current heading without modification.', 'Use the heading already present in the draft.', 'Change nothing.', 'Make sure the existing wording remains unchanged.', 'Explain why no edits are needed.', 'Make no changes.', 'Do nothing.', 'Everything is already correct.', 'The existing draft is already correct.', 'No repair is needed.', 'No action is required.', 'Nothing needs to change.', 'The draft should remain as written.', 'No edits.', 'Looks acceptable.', 'Use the existing wording unchanged.', 'Use the current text as is.']) {
    const held = await simulate('reasoning',[{verdict:'FAILED',findings:[{requirement:'R5',evidence:'Cost',change,edit:null}]}]);
    assert.equal(held.outcome,'incomplete');
    assert.equal(held.revisions,0);
    assert.match(held.routes[0].blocked!,/instruction/);
  }
});

for (const change of ['Use the correct heading number from the filename.', 'Quantify the temporary storage cost in Consequences.',
  'Do not permit retirement until an operator has restored the export in an empty environment and retrieved a representative record.',
  'No status field should appear; remove the existing Status line.',
  'Explain why the original store must remain unchanged.',
  'Explain the temporary storage cost; keep the retirement condition unchanged.']) {
test('a precise correction reaches the author: '+change,async()=>{
  const correction: Judgment={verdict:'FAILED',findings:[{
    requirement:'R5', evidence:'Consequences', change,edit:{operation:'add',target:'original'},
  }]};
  const p=plan('reasoning'), events:Event[]=[];
  await trial(p.trials[0],packet,{
    async assess(stage){return stage.round===0?correction:pass;},
    async revise(_,draft,review){assert.deepEqual(review,correction);return draft.state.artifact+' plus cost';},
  },e=>events.push(e),3);
  const [row]=report(p,events,check);
  assert.equal(row.revisions,1);
  assert.equal(row.outcome,'accepted');
});
}

test('only complete, supported edits authorize a batch; prose cannot dispatch a repair',async()=>{
  for(const edit of [undefined,null,{operation:'keep',target:'original'},{operation:'add',target:'stale'},
    {operation:'replace',target:'   '},{operation:'remove',target:'original',other:true}]) {
    const result = await simulate('reasoning',[{verdict:'FAILED',findings:[
      {requirement:'R1',evidence:'Missing',change:'Explain the change',edit:{operation:'add',target:'original'}},
      {requirement:'R5',evidence:'Missing',change:'Add the cost',edit},
    ]} as Judgment]);
    assert.equal(result.outcome,'incomplete');
    assert.equal(result.revisions,0);
  }
});

test('reject stale anchors, repeated targets in the document, and unrecognized requirements',async()=>{
  for (const [artifact, requirement, target] of [
    ['new line','R1','old line'],
    ['ambiguous\nambiguous','R1','ambiguous'],
    ['new line','R999','new line'],
  ]) {
    const x=plan('reasoning');
    const events:Event[]=[];
    const input={...packet,state:{...packet.state,artifact}};
    await trial(x.trials[0], input, {
      async assess(){return {verdict:'FAILED',findings:[{
        requirement,evidence:'omission',change:'Supply the missing material',edit:{operation:'add',target},
      }]};},
      async revise(){throw Error('invalid handoff reached the author');},
    },e=>events.push(e),1);
    const last=events.at(-1);
    assert.ok(last?.kind==='end' && last.outcome==='incomplete');
  }
});

test('two requested edits reach the author together without English verb matching',async()=>{
  const review: Judgment={verdict:'FAILED', findings:[
    {requirement:'R1',evidence:'Missing',change:'Include the reason',edit:{operation:'add',target:'original'}},
    {requirement:'R5',evidence:'Missing',change:'Coût à préciser.',edit:{operation:'replace',target:'original'}},
  ]};
  let calls=0;
  const events:Event[]=[];
  await trial(plan('jev').trials[0],packet,{
    async assess(stage){return stage.round?pass:review;},
    async revise(_,draft,batch){calls++;assert.deepEqual(batch,review);return draft.state.artifact+' amended';}
  },e=>events.push(e),1);
  assert.equal(calls,1);
  assert.equal(report(plan('jev'),events,check)[0].outcome,'accepted');
});

test('fixed replay rejects a changed batch even with a matching original draft',async()=>{
  const p={...plan('reasoning'),settings:{feedbackVersion,reviewInstruction:'review',instruction:'revise',generateInstruction:'generate'}};
  const events:Event[]=[];
  let call=0;
  const capture=(stage:import('./loop.ts').Stage,content:unknown,output:unknown)=>{
    const request={systemPrompt:stage.role==='reasoning'?'review':'revise',
      messages:[{role:'user',timestamp:1,content:JSON.stringify(content)}]};
    events.push({...stage,kind:'request',model:'test',request,call:++call});
    events.push({...stage,kind:'response',call,ms:0,usage:null,stopped:true,output});
  };
  await trial(p.trials[0],packet,{
    async assess(stage,{state}){
      const result=stage.round===0?fail:pass;
      capture(stage,state,result);
      return result;
    },
    async revise(stage,{state},review){
      capture(stage,{state,review},'corrected');
      return 'corrected';
    },
  },e=>events.push(e),p.limit);
  await verifyFixed(p,events);
  const bogusHold=structuredClone(events);
  const passEvent=bogusHold.find(e=>e.kind==='assessment' && e.round===1);
  if (passEvent?.kind!=='assessment') assert.fail('expected a pass');
  passEvent.blocked='not justified';
  const end=bogusHold.at(-1);
  if (end?.kind!=='end') assert.fail('expected terminal event');
  end.outcome='incomplete';
  await assert.rejects(verifyFixed(p,bogusHold),/Hold without a governing rejection/);
  const tampered=structuredClone(events);
  const request=tampered.find(e=>e.kind==='request' && e.role==='author');
  if (request?.kind!=='request') assert.fail('missing author request');
  const messages=(request.request as {messages:{content:string}[]}).messages;
  const submitted=JSON.parse(messages[0].content);
  submitted.review.findings[0].edit.operation='remove';
  messages[0].content=JSON.stringify(submitted);
  await assert.rejects(verifyFixed(p,tampered),/evidence changed/);
});

test('a torn append does not discard earlier measurements or hide corrupt interior lines', () => {
  const messages:string[] = [];
  const rows = readJournal('{"kind":"start"}\n{"kin',s=>messages.push(s));
  assert.equal(rows.length,1);
  assert.equal(messages.length,1);
  assert.throws(()=>readJournal('wrong\n',()=>{}));
});

test('a workflow pass and an independent failure remain distinct', async () => {
  const p = plan('jev'), events: Event[] = [];
  await trial(p.trials[0],packet,{async assess(){return pass;},async revise(){throw Error();}},e=>events.push(e),3);
  const [before] = report(p,events,check);
  assert.equal(before.correctness,'unscored');
  const score = {hash:before.finalHash!,correct:false,scorer:'reader',reason:'A condition was removed'};
  const [after] = report(p,events,check,[score]);
  assert.equal(after.outcome,'accepted');
  assert.equal(after.correctness,'incorrect');
  assert.throws(()=>report(p,events,check,[score,score]),/ambiguous/);
});

test('a fixed workflow stops and reports classifier failure without losing earlier outcomes',async()=>{
  const {samples,trials}=await decisionInputs();
  const events:Event[]=[];
  const p={samples,trials,limit:1};
  const roles:Roles={
    async assess(stage){
      if (stage.trial===trials[1].id) throw Error('bad response');
      return pass;
    },
    async revise(){throw Error('unexpected revision');},
  };
  await assert.rejects(async()=>{
    for (const t of trials) await runTrial(t,samples[t.sample],roles,e=>events.push(e),1);
  },/bad response/);
  const rows=report(p,events,check);
  assert.deepEqual(rows.slice(0,3).map(r=>r.outcome),['accepted','workflow-error','not-started']);
});

test('an unchanged response consumes the attempt budget without counting as an edit', async () => {
  const p = plan('jev'), events: Event[] = [];
  await trial(p.trials[0],packet,{async assess(){return fail;},async revise(){return packet.state.artifact;}},e=>events.push(e),1);
  const row=report(p,events,check)[0];
  assert.equal(row.routes.length,1);
  assert.equal(row.unchangedAttempts,1);
  assert.equal(row.revisions,0);
  assert.equal(row.outcome,'non-convergent');
});

test('the last review is recorded even when another repair is forbidden', async () => {
  const x = await simulate('jev',[fail,fail,fail,fail]);
  assert.equal(x.revisions,3);
  assert.equal(x.routes.length,4);
  assert.equal(x.outcome,'non-convergent');
  assert.equal((await simulate('reasoning',[blocked])).outcome,'incomplete');
});

test('unstarted, interrupted and missing usage cannot be counted as successful free work', async () => {
  const events: Event[] = [];
  const p = plan('jev');
  assert.equal(report(p,events,check)[0].outcome,'not-started');
  const stage = {trial:'X',role:'jev',round:0} as const;
  await assert.rejects(trial(p.trials[0],packet,{
    async assess() {
      events.push({...stage,kind:'request',model:'M',call:1,request:{}});
      throw Error('stopped');
    },
    async revise() {throw Error('unexpected revision');},
  },e=>events.push(e),3),/stopped/);
  const row = report(p,events,check)[0];
  assert.equal(row.outcome,'interrupted');
  assert.equal(row.usage[0].input,null);
  assert.equal(row.attempts,1);
  assert.equal(row.calls,null);
  assert.equal(row.elapsedMs,null);
  events.push({...stage,kind:'response',call:1,ms:2,usage:{input:0},stopped:false,output:null});
  const measured = report(p,events,check)[0].usage[0];
  assert.equal(measured.input,0);
  assert.equal(measured.output,null);
  assert.throws(()=>report({...p,samples:{a:{...packet,rules:[{id:'R2',kind:'rule',text:'changed'}]}}},events,check),/mismatch/);
});
