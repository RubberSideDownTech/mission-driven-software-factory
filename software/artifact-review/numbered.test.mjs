import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync, mkdirSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import register from '../../.pi/extensions/artifact-review.ts';
import {reviewPath} from './review-path.mjs';
import {snapshot} from './review.mjs';
import {makeJevJudge} from './jev-judge.ts';
import {makeReasoningJudge} from './reasoning-judge.ts';
import {assessCase, cases} from './decision-cases.mjs';

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'numbered-'));
  t.after(() => rmSync(root, {recursive: true, force: true}));
  execFileSync('git', ['init', '-q', root]);
  for (const dir of ['stories', 'decisions']) mkdirSync(join(root, dir));
  return {root, put: (name, body) => writeFileSync(join(root, name), body)};
}

const contract = '## Requirements\n- input: peers\n- [R3] No status.\n- [R5] State cost.';
const path = 'decisions/0001-test.md';
const assess = (root, judge) => reviewPath(root, path, snapshot(root), judge);

test('the contract resolver follows the family, excludes self and preserves the original rule text', async t => {
  const {root, put} = fixture(t);
  put('stories/story_spec.md', '```review-contract\ninput: peers\nrule: No status.\nrule: State cost.\n```');
  put('stories/a.md', 'A');
  put('stories/b.md', 'B');
  put(path, 'C');
  const result = await reviewPath(root, 'stories/a.md', snapshot(root), (state, rules) => {
    assert.deepEqual(state.peers, ['stories/b.md']);
    assert.deepEqual(state.companions, {'stories/b.md':'B'});
    assert.equal(state.context.peerApproval['stories/b.md'], 'unknown');
    assert.equal(rules[1].text, 'State cost.');
    return {verdict:'PASSED'};
  });
  assert.equal(result.result.verdict, 'PASSED');
});

test('ordinary Requirements headings in other families do not override fenced contracts', async t => {
  const {root, put} = fixture(t);
  put('stories/story_spec.md','## Requirements\nRead the brief.\n```review-contract\nrule: Read it.\n```');
  put('stories/a.md','A');
  const result = await reviewPath(root,'stories/a.md',snapshot(root),(_, rules) => {
    assert.equal(rules[0].id,'L4');
    return {verdict:'PASSED'};
  });
  assert.equal(result.result.verdict,'PASSED');
});

test('mixed decision declarations and missing story fences cannot replace the contract', async t => {
  const {root, put} = fixture(t);
  put('stories/story_spec.md', contract);
  put('stories/a.md', 'A');
  put('decisions/decision_spec.md', contract + '\n```review-contract\nrule: Unrelated.\n```');
  put(path, 'B');
  for (const candidate of ['stories/a.md', path]) {
    const r = await reviewPath(root, candidate, snapshot(root), () => assert.fail('unexpected review'));
    assert.match(r.result.incomplete, /missing review-contract|Conflicting review/);
  }
});

test('invalid or empty numbered contracts never reach a judge', async t => {
  const {root, put} = fixture(t);
  put(path, 'A');
  for (const spec of ['## Requirements', contract + '\n- [R3] Duplicate', contract + '\n- input: ../secret', contract + '\n- malformed']) {
    put('decisions/decision_spec.md', spec);
    const blocked = await assess(root, () => assert.fail('unreachable'));
    assert.match(blocked.result.incomplete, /numbered|duplicate/);
  }
});

function registry(answers) {
  return {findOfType: () => ({}), classify: async (_, request) => {
    const choices = request?.questions?.R5S0
      ? {R3action0:'remove', R5action1:'downside', R5focus:'L3', R3S2:'no', R5S2:'no', R3S0:'yes', R5S0:'no', R3S1:'no', R5S1:'yes'}
      : answers;
    return {stopReason:'stop', answers:Object.fromEntries(Object.entries(choices).map(([id, choice]) => [id, {type:'choice', choice}]))};
  }};
}

test('one judgment contains both locations and corrections; absent, invalid and uncertain answers cannot pass', async t => {
  const {root, put} = fixture(t);
  put(path, 'Status: Active\nThe gain.\nThe choice.');
  put('decisions/decision_spec.md', contract);
  const review = choices => assess(root, makeJevJudge(registry(choices)));
  const failed = await review({R3:'L1',R5:'L2'});
  assert.deepEqual(failed.result, {verdict:'FAILED', findings:[
    {requirement:'R3 No status.', evidence:'L1 Status: Active', change:'Remove forbidden material (decisions/0001-test.md, L1 Status: Active). No status.'},
    {requirement:'R5 State cost.', evidence:'L2 The gain.', change:'Explain the missing cost or risk (decisions/0001-test.md, L3 The choice.). State cost.'}
  ]});
  for (const R5 of [undefined,'L999','blocked']) {
    const incomplete = await review({R3:'clear',R5});
    assert.match(incomplete.result.incomplete, /R5/);
  }
  const mixed = await review({R3:'L1',R5:'blocked'});
  assert.match(mixed.result.incomplete,/R5.*\n.*R3/s);
});

test('a negative target vote or unsupported fact never yields an instruction to edit', async t => {
  const {root, put} = fixture(t);
  put(path,'A gain.');
  put('decisions/decision_spec.md',contract);
  for (const choice of ['no','yes']) {
    const judge = makeJevJudge({
      findOfType: () => ({}),
      classify: async (_, {questions}) => {
        const vote = (choice, confidence = 1) => ({type:'choice', choice, confidence});
        const answers = questions.R5S0
          ? {R5S0:vote(choice, 0.1), R5S1:vote('no'), R5action0:vote('downside')}
          : {R3:vote('clear'), R5:vote('L1')};
        return {stopReason:'stop', answers};
      },
    });
    const record = await reviewPath(root,path,snapshot(root),judge,{facts:'A risk.'});
    assert.match(record.result.incomplete,/No supported subject for R5/);
  }
});

test('one selected record, same packet, explicit subscription switch only', async t => {
  const {root, put} = fixture(t);
  put(path, 'A');
  put('decisions/0002-b.md', 'B');
  put('decisions/decision_spec.md', contract);
  const commands = {}, records = [], packets = [];
  register({registerCommand:(k,c)=>commands[k]=c, on(){}, appendEntry:(_,record)=>records.push(record),sendMessage(){}});
  const modelRegistry = {
    findOfType:()=>({}),
    classify:async (_, request)=>{
      packets.push(request.state);
      return registry({R3:'clear',R5:'clear'}).classify();
    },
    find:()=>({}),isUsingOAuth:()=>true,
    streamSimple:(_, request)=>{
      packets.push(JSON.parse(request.messages[0].content));
      return {result:async()=>({stopReason:'stop',content:[{type:'text',text:'{"verdict":"PASSED"}'}]})};
    }
  };
  const review = args=>commands['review-decisions'].handler(args,{cwd:root,modelRegistry});
  await review('jev '+path);
  await review('reasoning '+path);
  assert.equal(packets.length,2);
  assert.deepEqual(packets[0],packets[1]);
  assert.deepEqual(records.map(r=>r.result),[{verdict:'PASSED'},{verdict:'PASSED'}]);
  modelRegistry.isUsingOAuth=()=>false;
  await review('reasoning '+path);
  assert.match(records[2].result.incomplete,/unavailable/);
  assert.equal(packets.length,2);
});

test('reasoning reviewer cannot invent requirement IDs or return partial JSON', async () => {
  for(const text of ['{','{"verdict":"FAILED","findings":[{"requirement":"R99","change":"X","evidence":"L1"}]}']){
    const judge=makeReasoningJudge({find:()=>({}),isUsingOAuth:()=>true,streamSimple:()=>({
      result:async()=>({stopReason:'stop',content:[{type:'text',text}]})
    })});
    assert.ok((await assessCase(cases.single,judge)).result.incomplete);
  }
});
