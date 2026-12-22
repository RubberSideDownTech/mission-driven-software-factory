import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { copyFileSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import register from '../../.pi/extensions/artifact-review.ts';
import { reviewPath, reviewQuestions, specFor } from './review-path.mjs';
import { review, snapshot } from './review.mjs';
import { makeJevJudge } from './jev-judge.ts';

test('an unchanged decision can be submitted directly with the same finding as a changed decision', async t => {
  const root = mkdtempSync(join(tmpdir(), 'pi-selected-review-'));
  t.after(() => rmSync(root, {recursive: true, force: true}));
  execFileSync('git', ['init', '-q', root]);
  mkdirSync(join(root, 'decisions'));
  writeFileSync(join(root, 'decisions/decision_spec.md'), '```review-contract\nquestion: Explain the cost.\n```');
  const before = snapshot(root), path = 'decisions/0001-test.md';
  writeFileSync(join(root, path), 'Added review time.');
  const current = snapshot(root);
  const judge = (state, questions) => {
    assert.equal(state.artifact, 'Added review time.');
    assert.deepEqual(questions, [{id: 'L2', kind: 'question', text: 'Explain the cost.'}]);
    return {verdict: 'PASSED'};
  };
  const absentJudge = t.mock.fn(judge);
  const absent = await reviewPath(root, path, before, absentJudge);
  assert.equal(absent, undefined);
  assert.equal(absentJudge.mock.callCount(), 0);
  const direct = await reviewPath(root, path, current, judge);
  assert.equal(direct.result.verdict, 'PASSED');
  assert.deepEqual(await review(root, before, current, judge), [direct]);
  assert.deepEqual(await review(root, current, current, judge), []);
});

test('a replacement judge must return one unambiguous review outcome', async t => {
  const root = mkdtempSync(join(tmpdir(), 'pi-review-interface-'));
  t.after(() => rmSync(root, {recursive: true, force: true}));
  writeFileSync(join(root, 'a.md'), 'Draft');
  writeFileSync(join(root, 'a_spec.md'), 'Name the author.');
  const files = new Set(['a.md', 'a_spec.md']);
  const finding = {requirement: 'Name the author.', evidence: 'L1 Draft', change: 'Identify who wrote this.'};
  const hiddenRequirement = Object.defineProperty({...finding}, 'requirement', {enumerable: false});
  for (const invalid of [
    {verdict: 'FAILED', findings: [hiddenRequirement]},
    {verdict: 'FAILED', findings: [{...finding, extra: 'unexpected'}]},
    {verdict: 'FAILED', findings: new Array(1)},
    {verdict: 'FAILED', findings: Object.assign([null], {[Symbol.iterator]: function* () {}})},
    {verdict: 'FAILED', findings: Object.assign([finding], {map: () => []})},
    {verdict: 'FAILED', findings: [{requirement: finding.requirement}]},
    {verdict: 'PASSED', incomplete: 'Missing input'},
    {verdict: 'PASSED', findings: []},
    {incomplete: ''},
  ]) {
    const {result} = await reviewPath(root, 'a.md', files, () => invalid);
    assert.match(result.incomplete, /Invalid reviewer result/);
    assert.ok(!Object.hasOwn(result, 'verdict'));
  }
  let reads = 0;
  const changing = {get verdict() { return ++reads === 1 ? 'PASSED' : 'FAILED'; }};
  const {result} = await reviewPath(root, 'a.md', files, () => changing);
  assert.deepEqual(result, {verdict: 'PASSED'});
  assert.equal(reads, 1);
});

const sha256 = text => createHash('sha256').update(text).digest('hex');

function harness() {
  const callbacks = {}, commands = {}, reports = [], records = [];
  register({appendEntry(type, record) { assert.equal(type, 'artifact-review'); records.push(record); }, registerCommand: (name, command) => { commands[name] = command; }, on: (event, fn) => { callbacks[event] = fn; }, sendMessage: (message, options) => {
    assert.equal(options.triggerTurn, false);
    assert.equal(message.customType, 'review');
    reports.push(message.content);
  }});
  return {callbacks, commands, reports, records};
}

test('one persistent summary covers all passing artifacts in a turn', async t => {
  const root = mkdtempSync(join(tmpdir(), 'pi-summary-'));
  t.after(() => rmSync(root, {recursive: true, force: true}));
  execFileSync('git', ['init', '-q', root]);
  const {callbacks, records, reports} = harness();
  const ctx = {cwd: root, modelRegistry: {findOfType: () => ({}), classify: async () =>
    ({stopReason: 'stop', answers: {assessment: {type: 'choice', choice: 'clear'}}})}};
  const names = ['first', 'second', 'third'];
  for (const name of names) writeFileSync(join(root, name + '_spec.md'), 'Describe the outcome.');
  callbacks.before_agent_start({}, ctx);
  for (const name of names) writeFileSync(join(root, name + '.md'), 'A useful outcome.');
  await callbacks.agent_settled({}, ctx);
  assert.equal(records.length, 3);
  assert.equal(reports.length, 1);
  for (const name of names) assert.ok(reports[0].includes(`✓ ${name}.md`));
  assert.match(reports[0], /3 passed · 0 failed · 0 incomplete$/);
});

test('one mixed turn reports distinct totals and preserves each finding and blocker', async t => {
  const root = mkdtempSync(join(tmpdir(), 'pi-mixed-review-'));
  t.after(() => rmSync(root, {recursive: true, force: true}));
  execFileSync('git', ['init', '-q', root]);
  mkdirSync(join(root, 'decisions'));
  const spec = 'decisions/decision_spec.md';
  writeFileSync(join(root, spec), '```review-contract\nquestion: Explain the cost.\n```');
  const {callbacks, reports} = harness();
  const notices = [];
  const failed = ['0002-cache', '0003-index'];
  const blocked = ['0004-sync', '0005-import', '0006-export'];
  const ctx = {cwd: root, hasUI: true, ui: {notify: message => notices.push(message)},
    modelRegistry: {findOfType: () => ({}), classify: async (_, {state, questions}) => {
      if (blocked.includes(state.artifact)) throw Error(`Unavailable: ${state.artifact}`);
      const choice = state.artifact === '0001-store' ? 'clear' : 'L2';
      return {stopReason: 'stop', answers: questions.assessment
        ? {assessment: {type: 'choice', choice}}
        : {passage: {type: 'choice', choice: 'L1'}, change: {type: 'choice', choice: 'L2_1'}}};
    }}};
  callbacks.before_agent_start({}, ctx);
  for (const name of ['0001-store', ...failed, ...blocked]) writeFileSync(join(root, `decisions/${name}.md`), name);
  await callbacks.agent_settled({}, ctx);

  assert.deepEqual(notices, []);
  assert.equal(reports.length, 1);
  const [report] = reports;
  assert.match(report, /1 passed · 2 failed · 3 incomplete$/);
  assert.ok(report.includes('✓ decisions/0001-store.md'));
  for (const name of failed) {
    assert.ok(report.includes(`decisions/${name}.md — ${spec}: FAILED\nRequirement: L2 Explain the cost.\nEvidence: L1 ${name}\nChange: Explain the cost.`), report);
  }
  for (const name of blocked) {
    assert.ok(report.includes(`decisions/${name}.md — ${spec}: Incomplete: Unavailable: ${name}`), report);
  }
});

test('editing a story rule changes both the selectable requirement and the returned correction', async t => {
  const root = mkdtempSync(join(tmpdir(), 'pi-story-rule-'));
  t.after(() => rmSync(root, {recursive: true, force: true}));
  execFileSync('git', ['init', '-q', root]);
  mkdirSync(join(root, 'stories'));
  writeFileSync(join(root, 'stories/draft.md'), 'The file is unchanged.');
  const {commands, records} = harness();
  for (const rule of ['Describe the file state.', 'Distinguish blocking from pausing the write.']) {
    writeFileSync(join(root, 'stories/story_spec.md'), ['An unrelated writing tip.', '```review-contract', `rule: ${rule}`, '```'].join('\n'));
    const ctx = {cwd: root, modelRegistry: {findOfType: () => ({}), classify: async (_, {questions}) => {
      if (!questions.assessment) {
        assert.deepEqual(Object.keys(questions), ['passage']);
        return {stopReason: 'stop', answers: {passage: {type: 'choice', choice: 'L1'}}};
      }
      const {instructions} = questions.assessment;
      assert.doesNotMatch(instructions, /requirement choices|clear if none is unmet/i);
      assert.match(instructions, /clear only when every applicable criterion can be assessed and none is unmet/);
      assert.equal(questions.assessment.criteria.L3, `Demonstrated mismatch: ${rule}`);
      assert.deepEqual(Object.keys(questions.assessment.criteria).sort(), ['L3', 'clear', 'missing_L3', 'uncertain_L3']);
      assert.ok(!questions.verdict && !questions.requirement);
      assert.ok(!Object.hasOwn(questions, 'change'));
      const choose = choice => ({type: 'choice', choice});
      return {stopReason: 'stop', answers: {assessment: choose('L3'), passage: choose('L1')}};
    }}};
    await commands['review-stories'].handler('', ctx);
    assert.deepEqual(records.at(-1).result.findings, [{requirement: `L3 ${rule}`, evidence: 'L1 The file is unchanged.', change: rule}]);
  }
});

test('unsupported rule findings and conflicting question answers cannot become verdicts', async () => {
  const state = {path: 'stories/a.md', spec: 'A direction.', artifact: 'A draft.', companions: {}};
  const choose = choice => ({type: 'choice', choice});
  const assess = (kind, answers) => makeJevJudge({findOfType: () => ({}), classify: async () => ({stopReason: 'stop', answers})})(state, [{id: 'L1', kind, text: 'Name the requester.'}]);
  await assert.rejects(assess('rule', {verdict: choose('mismatch'), requirement: choose('none')}), /valid completed assessment/);
  assert.match((await assess('rule', {assessment: choose('L1'), passage: choose('L99')})).incomplete, /valid evidence citation/);
  assert.match((await assess('rule', {assessment: choose('missing_L1')})).incomplete, /companion.*L1 Name the requester/);
  await assert.rejects(assess('question', {verdict: choose('clear'), requirement: choose('L1')}), /valid completed assessment/);
  assert.match((await assess('question', {assessment: choose('uncertain_L1')})).incomplete, /L1 Name the requester/);
});

test('only a suspected mismatch launches the evidence review', async t => {
  const state = {path: 'a.md', spec: 'Name the requester.', artifact: 'Draft', companions: {}};
  for (const [choice, calls] of [['clear', 1], ['missing_L2', 1], ['uncertain_L2', 1], ['L1', 2]]) {
    const classify = t.mock.fn(async (_, {questions}) => ({stopReason: 'stop', answers: questions.assessment
      ? {assessment: {type: 'choice', choice}} : {passage: {type: 'choice', choice: 'L1'}}}));
    const result = await makeJevJudge({findOfType: () => ({}), classify})(state, [
      {id: 'L1', kind: 'rule', text: state.spec}, {id: 'L2', kind: 'question', text: 'Is the term defined?'},
    ]);
    if (choice.endsWith('_L2')) assert.match(result.incomplete, /L2 Is the term defined\?$/);
    assert.equal(classify.mock.callCount(), calls, choice);
  }
});

test('an interrupted evidence review cannot substantiate a mismatch', async () => {
  const choose = choice => ({type: 'choice', choice});
  const judge = makeJevJudge({findOfType: () => ({}), classify: async (_, {questions}) => questions.assessment
    ? {stopReason: 'stop', answers: {assessment: choose('L1')}}
    : {stopReason: 'aborted', answers: {passage: choose('L1'), change: choose('L1_1')}}});
  const result = await judge({path: 'a.md', spec: 'Name the requester.', artifact: 'Draft', companions: {}}, [{id: 'L1', kind: 'question', text: 'Who requested this?'}]);
  assert.deepEqual(result, {incomplete: 'Judge did not finish identifying support for L1 Who requested this?'});
});

test('a mixed contract returns the selected rule itself or the selected correction for a question', async t => {
  const root = mkdtempSync(join(tmpdir(), 'pi-mixed-contract-'));
  t.after(() => rmSync(root, {recursive: true, force: true}));
  execFileSync('git', ['init', '-q', root]);
  mkdirSync(join(root, 'stories'));
  const direction = 'Identify the requester.', rule = 'Distinguish a blocked write from a paused one.', question = 'Is the requester named?';
  writeFileSync(join(root, 'stories/story_spec.md'), [direction, '```review-contract', `rule: ${rule}`, `question: ${question}`, '```', 'For example, a clerk submits a draft.'].join('\n'));
  writeFileSync(join(root, 'stories/draft.md'), 'The file is unchanged.');
  const {commands, records} = harness();
  for (const [id, text, expectedChange] of [['L3', rule, rule], ['L4', question, direction]]) {
    const ctx = {cwd: root, modelRegistry: {findOfType: () => ({}), classify: async (_, {questions}) => {
      const choose = choice => ({type: 'choice', choice});
      if (questions.assessment) {
        assert.deepEqual(Object.keys(questions), ['assessment']);
        assert.equal(questions.assessment.criteria.L3, `Demonstrated mismatch: rule: ${rule}`);
        assert.equal(questions.assessment.criteria.L4, `Demonstrated mismatch: question: ${question}`);
        return {stopReason: 'stop', answers: {assessment: choose(id)}};
      }
      if (id === 'L3') assert.ok(!questions.change);
      else {
        assert.equal(questions.change.criteria.L1_1, direction);
        assert.equal(questions.change.criteria.L6_1, 'For example, a clerk submits a draft.');
        assert.match(questions.change.instructions, /Do not select examples, unrelated text, or review questions/);
      }
      return {stopReason: 'stop', answers: {passage: choose('L1'), change: choose('L1_1')}};
    }}};
    await commands['review-stories'].handler('', ctx);
    assert.deepEqual(records.at(-1).result.findings, [{requirement: `${id} ${text}`, evidence: 'L1 The file is unchanged.', change: expectedChange}]);
  }
});

test('/review-decisions reviews existing records without a turn or a file change', async t => {
  const root = mkdtempSync(join(tmpdir(), 'pi-review-command-'));
  t.after(() => rmSync(root, {recursive: true, force: true}));
  execFileSync('git', ['init', '-q', root]);
  mkdirSync(join(root, 'decisions'));
  const put = (name, content) => writeFileSync(join(root, 'decisions', name), content);
  put('decision_spec.md', '```review-contract\nquestion: Why?\n```');
  put('0002-second.md', 'Second'); put('0001-first.md', 'First');
  put('0003-example_spec.md', 'Not a record');
  const {commands, reports} = harness(), calls = [];
  const ctx = {cwd: join(root, 'decisions'), modelRegistry: {findOfType: () => ({}), classify: async (_, {state}) => {
    calls.push(state.artifact);
    return {stopReason: 'stop', answers: {assessment: {type: 'choice', choice: 'clear'}}};
  }}};
  await commands['review-decisions'].handler('', ctx);
  assert.deepEqual(calls, ['First', 'Second']);
  assert.equal(reports.length, 1);
  assert.match(reports[0], /^Artifact review: decisions \(advisory\)/);
  for (const name of ['0001-first', '0002-second']) assert.ok(reports[0].includes(`decisions/${name}.md — decisions/decision_spec.md: PASSED`));
});

test('each new command and the settled hook submit the same artifact, criteria, and companions', async t => {
  const root = mkdtempSync(join(tmpdir(), 'pi-review-families-'));
  t.after(() => rmSync(root, {recursive: true, force: true}));
  execFileSync('git', ['init', '-q', root]);
  for (const dir of ['domain', 'stories', 'notebook/entries', 'notebook/experiments']) mkdirSync(join(root, dir), {recursive: true});
  const targets = {
    notebook: 'notebook/entries/observation', experiments: 'notebook/experiments/question',
    glossary: 'domain/glossary', charter: 'domain/charter', references: 'domain/references',
    stories: 'stories/draft-abea9c52-0d2b-4eff-b6f5-b8236420bb72',
  };
  const sharedSpecs = {
    stories: 'stories/story_spec.md',
    notebook: 'notebook/entries/entry_spec.md',
    experiments: 'notebook/experiments/experiment_spec.md',
  };
  for (const [name, base] of Object.entries(targets)) {
    const spec = sharedSpecs[name] ?? `${base}_spec.md`;
    copyFileSync(new URL(`../../${spec}`, import.meta.url), join(root, spec));
    writeFileSync(join(root, `${base}.md`), 'Initial draft');
  }
  writeFileSync(join(root, 'stories/README.md'), 'Index');
  const {commands, callbacks, reports, records} = harness(), calls = [];
  assert.deepEqual(Object.keys(commands).sort(), [...Object.keys(targets), 'decisions'].map(n => `review-${n}`).sort());
  const ctx = {cwd: root, modelRegistry: {findOfType: () => ({}), classify: async (_, prompt) => {
    calls.push(prompt);
    return {stopReason: 'stop', answers: {assessment: {type: 'choice', choice: 'clear'}}};
  }}};
  for (const [name, base] of Object.entries(targets)) {
    callbacks.before_agent_start({}, ctx);
    const revised = name === 'stories' ? '# Revised draft — abea9c52-0d2b-4eff-b6f5-b8236420bb72' : 'Revised draft';
    writeFileSync(join(root, `${base}.md`), revised);
    await callbacks.agent_settled({}, ctx);
    assert.equal(reports.length, 1);
    assert.ok(reports[0].includes(`✓ ${base}.md`));
    assert.deepEqual(records.at(-1).result, {verdict: 'PASSED'});
    assert.equal(records.at(-1).artifactSha256, sha256(revised));
    assert.equal(records.at(-1).specSha256, sha256(readFileSync(join(root, records.at(-1).spec))));
    await commands[`review-${name}`].handler('', ctx);
    reports.length = 0;
    const [changed, selected] = calls;
    assert.equal(calls.length, 2, reports.join('\n'));
    assert.deepEqual(changed, selected);
    assert.equal(selected.state.path, `${base}.md`);
    assert.equal(records.at(-1).spec, sharedSpecs[name] ?? `${base}_spec.md`);
    if (name === 'stories') assert.ok(!Object.values(selected.questions.assessment.criteria).some(q => q.includes('filename UUIDv4')));
    else if (name !== 'charter') {
      const criteria = Object.fromEntries(Object.entries(selected.questions.assessment.criteria).filter(([id]) => /^L\d+$/.test(id)));
      assert.ok(Object.keys(criteria).length > 0);
      const lines = selected.state.spec.split(/\r?\n/);
      for (const [id, text] of Object.entries(criteria)) {
        const line = lines[Number(id.slice(1)) - 1];
        assert.match(line, /^(rule|question): /, `${name} criterion ${id}`);
        assert.equal(text, `Demonstrated mismatch: ${line.replace(/^(rule|question): /, '')}`, `${name} criterion ${id}`);
      }
    }
    calls.length = 0;
  }
});

test('neither notebook commands nor the hook submit raw evidence, nested fixtures, indexes or specs', async t => {
  const root = mkdtempSync(join(tmpdir(), 'pi-notebook-scope-'));
  t.after(() => rmSync(root, {recursive: true, force: true}));
  execFileSync('git', ['init', '-q', root]);
  const {commands, callbacks, records, reports} = harness();
  const ctx = {cwd: root};
  callbacks.before_agent_start({}, ctx);
  for (const dir of ['runs/example', 'evidence/example', 'entries/fixtures', 'experiments/fixtures', 'entries', 'experiments']) {
    const folder = join(root, 'notebook', dir);
    mkdirSync(folder, {recursive: true});
    const name = dir.includes('/') ? 'sample' : 'README';
    writeFileSync(join(folder, `${name}.md`), 'Not a review candidate');
    writeFileSync(join(folder, `${name}_spec.md`), 'A sibling spec must not opt this file in.');
    writeFileSync(join(folder, 'data.json'), '{}');
  }
  await callbacks.agent_settled({}, ctx);
  assert.deepEqual(reports, []);
  for (const name of ['notebook', 'experiments']) {
    await commands[`review-${name}`].handler('', ctx);
    assert.match(reports.pop(), /No matching artifacts found/);
  }
  assert.deepEqual(records, []);
});

for (const [dir, spec] of [['entries', 'entry_spec.md'], ['experiments', 'experiment_spec.md']]) {
  test(`notebook/${dir} uses only the shared requirements when both specs exist before review`, async t => {
    const root = mkdtempSync(join(tmpdir(), 'pi-notebook-precedence-'));
    t.after(() => rmSync(root, {recursive: true, force: true}));
    const folder = `notebook/${dir}`;
    mkdirSync(join(root, folder), {recursive: true});
    const artifact = `${folder}/example.md`, contract = `${folder}/${spec}`;
    const shared = '```review-contract\nrule: Identify the evidence.\n```';
    const docs = {
      [artifact]: 'Candidate',
      [contract]: shared,
      [`${folder}/example_spec.md`]: '```review-contract\nrule: Require a diagram.\n```',
    };
    for (const [path, content] of Object.entries(docs)) writeFileSync(join(root, path), content);
    const judge = t.mock.fn(() => ({verdict: 'PASSED'}));
    const record = await reviewPath(root, artifact, new Set(Object.keys(docs)), judge);
    assert.equal(record.spec, contract);
    assert.equal(record.result.verdict, 'PASSED');
    assert.equal(judge.mock.callCount(), 1);
    const [state, requirements] = judge.mock.calls[0].arguments;
    assert.equal(state.spec, shared);
    assert.deepEqual(requirements, [{id: 'L2', kind: 'rule', text: 'Identify the evidence.'}]);
  });

  test(`notebook/${dir} cannot bypass its shared contract with a sibling spec`, async t => {
    const root = mkdtempSync(join(tmpdir(), 'pi-notebook-contract-'));
    t.after(() => rmSync(root, {recursive: true, force: true}));
    execFileSync('git', ['init', '-q', root]);
    const folder = `notebook/${dir}`;
    mkdirSync(join(root, folder), {recursive: true});
    const artifact = `${folder}/example.md`, contract = `${folder}/${spec}`;
    writeFileSync(join(root, artifact), 'Candidate');
    writeFileSync(join(root, folder, 'example_spec.md'), 'Not the contract');
    const judge = t.mock.fn();
    const record = await reviewPath(root, artifact, snapshot(root), judge);
    assert.equal(record.spec, contract);
    assert.match(record.result.incomplete, /Required spec unavailable/);
    assert.equal(judge.mock.callCount(), 0);
    const {callbacks, records} = harness();
    const ctx = {cwd: root};
    callbacks.before_agent_start({}, ctx);
    copyFileSync(new URL(`../../${contract}`, import.meta.url), join(root, contract));
    assert.equal(callbacks.tool_call({toolName: 'edit', input: {path: artifact}}, ctx).block, true);
    writeFileSync(join(root, artifact), 'Changed outside the edit tool');
    await callbacks.agent_settled({}, ctx);
    assert.match(records[0].result.incomplete, /Artifact and spec/);
  });
}

test('the shipped story contract rejects a one-character UUID mismatch before classification', async t => {
  const root = mkdtempSync(join(tmpdir(), 'pi-shipped-story-id-'));
  t.after(() => rmSync(root, {recursive: true, force: true}));
  mkdirSync(join(root, 'stories'));
  const spec = 'stories/story_spec.md';
  copyFileSync(new URL(`../../${spec}`, import.meta.url), join(root, spec));
  const path = 'stories/example-abea9c52-0d2b-4eff-b6f5-b8236420bb72.md';
  const title = '# Example — abea9c52-0d2b-4eff-b6f5-b8236420bb73';
  writeFileSync(join(root, path), title);
  const judge = t.mock.fn(() => ({verdict: 'PASSED'}));
  const {result} = await reviewPath(root, path, new Set([path, spec]), judge);
  assert.equal(judge.mock.callCount(), 0);
  assert.equal(result.verdict, 'FAILED');
  assert.equal(result.findings[0].evidence, `L1 ${title}`);
});

test('invalid, missing and mismatched story IDs fail with title evidence before classification', async t => {
  const root = mkdtempSync(join(tmpdir(), 'pi-story-id-'));
  t.after(() => rmSync(root, {recursive: true, force: true}));
  mkdirSync(join(root, 'stories'));
  const spec = 'stories/story_spec.md', valid = 'abea9c52-0d2b-4eff-b6f5-b8236420bb72';
  const wording = 'Do both identifiers match exactly?';
  writeFileSync(join(root, spec), `\`\`\`review-contract\ncheck: story-uuid-match | ${wording}\n\`\`\``);
  for (const [filename, heading] of [[valid, valid.toUpperCase()], ['missing', valid], [valid, ''], [valid.replace('-4', '-1'), valid.replace('-4', '-1')]]) {
    const path = `stories/a-${filename}.md`, title = `# Example — ${heading}`;
    writeFileSync(join(root, path), title);
    const record = await reviewPath(root, path, new Set([path, spec]), () => assert.fail('unexpected judge call'));
    assert.equal(record.result.verdict, 'FAILED');
    assert.equal(record.result.findings[0].evidence, `L1 ${title}`);
    assert.equal(record.result.findings[0].requirement, `L2 ${wording}`);
  }
});

test('an unavailable family spec is incomplete; unrelated Markdown and removed files are silent', async t => {
  const root = mkdtempSync(join(tmpdir(), 'pi-story-without-spec-'));
  t.after(() => rmSync(root, {recursive: true, force: true}));
  execFileSync('git', ['init', '-q', root]);
  mkdirSync(join(root, 'stories'));
  writeFileSync(join(root, 'old.md'), 'Removed');
  const {callbacks, records, reports} = harness();
  const ctx = {cwd: root};
  callbacks.before_agent_start({}, ctx);
  rmSync(join(root, 'old.md'));
  writeFileSync(join(root, 'other.md'), 'No applicable spec');
  writeFileSync(join(root, 'stories/draft.md'), 'New story');
  await callbacks.agent_settled({}, ctx);
  assert.equal(records.length, 1);
  assert.equal(records[0].path, 'stories/draft.md');
  assert.equal(records[0].spec, 'stories/story_spec.md');
  assert.ok(records[0].result.incomplete);
  assert.equal(records[0].result.verdict, undefined);
  assert.equal(reports.length, 1);
  assert.match(reports[0], /Incomplete:/);
  assert.doesNotMatch(reports[0], /other\.md|old\.md|FAILED|PASSED/);
});

test('a registered sibling supplies its real contract questions and companions even for an unnumbered document', async t => {
  const root = mkdtempSync(join(tmpdir(), 'pi-registered-sibling-'));
  t.after(() => rmSync(root, {recursive: true, force: true}));
  for (const dir of ['decisions', 'domain']) mkdirSync(join(root, dir));
  const path = 'decisions/decision.md', spec = 'decisions/decision_spec.md', input = 'domain/glossary.md';
  const docs = {
    [path]: 'Draft', [input]: 'Definition',
    [spec]: ['````markdown', '```review-contract', 'question: Example?', '```', '````',
      '```review-contract', `input: ${input}`, 'question: Why?', 'question: Explain the cost.', '```'].join('\n'),
  };
  for (const [name, content] of Object.entries(docs)) writeFileSync(join(root, name), content);
  const judge = t.mock.fn(() => ({verdict: 'PASSED'}));
  const result = await reviewPath(root, path, new Set(Object.keys(docs)), judge);
  assert.equal(result.result.verdict, 'PASSED');
  const [[state, questions]] = judge.mock.calls.map(call => call.arguments);
  assert.deepEqual(questions, [{id: 'L8', kind: 'question', text: 'Why?'}, {id: 'L9', kind: 'question', text: 'Explain the cost.'}]);
  assert.deepEqual(state.companions, {[input]: 'Definition'});
});

test('a story-specific sibling spec overrides the shared contract and uses legacy questions', async t => {
  const root = mkdtempSync(join(tmpdir(), 'pi-review-override-'));
  t.after(() => rmSync(root, {recursive: true, force: true}));
  mkdirSync(join(root, 'stories'));
  const path = 'stories/example.md', sibling = 'stories/example_spec.md';
  const docs = {[path]: 'Draft', [sibling]: 'Explain the cost.', 'stories/story_spec.md': '```review-contract\nquestion: Why?\n```'};
  for (const [name, content] of Object.entries(docs)) writeFileSync(join(root, name), content);
  const finding = await reviewPath(root, path, new Set(Object.keys(docs)), (_, questions) => {
    assert.deepEqual(questions, [{id: 'L1', kind: 'question', text: 'Explain the cost.'}]);
    return {verdict: 'PASSED'};
  });
  assert.equal(finding.spec, sibling);
  assert.equal(finding.result.verdict, 'PASSED');
});

test('one settled-turn report for direct and shell changes; no re-review of earlier dirt', async t => {
  const root = mkdtempSync(join(tmpdir(), 'pi-review-'));
  t.after(() => rmSync(root, {recursive: true, force: true}));
  execFileSync('git', ['init', '-q', root]);
  const put = (p, s) => writeFileSync(join(root, p), s);
  mkdirSync(join(root, 'decisions')); put('decisions/decision_spec.md', '```review-contract\n\nquestion: Explain the cost.\n```');
  put('dirty.md', 'preexisting'); put('.gitignore', '.secret\n');
  const {callbacks, reports} = harness(), calls = [];
  const ctx = { cwd: root, modelRegistry: { findOfType: () => ({}), classify: async (_, {state, questions}) => {
    calls.push(state);
    return {stopReason: 'stop', answers: questions.assessment ? {assessment: {type:'choice', choice:'L3'}} : {passage: {type:'choice', choice:'L1'}, change: {type:'choice', choice:'L3_1'}}};
  } } };
  callbacks.before_agent_start({}, ctx);
  put('decisions/0001-test.md', 'intermediate');
  execFileSync('sh', ['-c', 'echo final > decisions/0001-test.md; touch .secret new.txt'], {cwd:root});
  await callbacks.agent_settled({}, ctx);
  assert.deepEqual(calls.map(s => s.suspectedMismatch), [undefined, 'L3 Explain the cost.']);
  assert.ok(calls.every(s => s.artifact === 'final\n'));
  const [report] = reports;
  assert.match(report, /FAILED\nRequirement: L3 Explain the cost.\nEvidence: L1 final\nChange: Explain the cost\./);
  assert.doesNotMatch(report, /new\.txt|dirty\.md|\.secret/);
  await callbacks.agent_settled({}, ctx);
  callbacks.before_agent_start({}, ctx);
  await callbacks.agent_settled({}, ctx);
  assert.equal(reports.length, 1);
  assert.equal(calls.length, 2);
});

test('report distinguishes absent artifact evidence from an unusable citation', async t => {
  const root = mkdtempSync(join(tmpdir(), 'pi-citation-'));
  t.after(() => rmSync(root, {recursive: true, force: true}));
  execFileSync('git', ['init', '-q', root]);
  const {callbacks, reports} = harness();
  const invalid = 'Incomplete: Judge did not return a valid evidence citation';
  for (const [passage, expected] of [['absent', 'Evidence: Required material is absent.'], [undefined, invalid], ['none', 'Incomplete: Supplied documents did not substantiate the suspected mismatch for L1 Include a date.'], ['L2', invalid]]) {
    const ctx = {cwd: root, modelRegistry: {findOfType: () => ({}), classify: async (_, {questions}) => ({stopReason: 'stop', answers: questions.assessment
      ? {assessment: {type: 'choice', choice: 'L1'}}
      : {passage: passage && {type: 'choice', choice: passage}, change: {type:'choice', choice:'L1_1'}}})}};
    writeFileSync(join(root, 'a_spec.md'), 'Include a date.');
    callbacks.before_agent_start({}, ctx);
    writeFileSync(join(root, 'a.md'), `Title ${passage}`);
    await callbacks.agent_settled({}, ctx);
    assert.ok(reports.pop().includes(expected));
  }
});

test('a criterion needing an unsupplied glossary is reported as not checked', async t => {
  const root = mkdtempSync(join(tmpdir(), 'pi-companion-'));
  t.after(() => rmSync(root, {recursive: true, force: true}));
  execFileSync('git', ['init', '-q', root]);
  writeFileSync(join(root, 'decision_spec.md'), 'Define shared terms in glossary.md.');
  const {callbacks, reports} = harness();
  const ctx = {cwd: root, modelRegistry: {findOfType: () => ({}), classify: async (_, prompt) => {
    assert.ok(Object.hasOwn(prompt.questions.assessment.criteria, 'missing_L1'));
    return {stopReason: 'stop', answers: {assessment: {type: 'choice', choice: 'missing_L1'}}};
  }}};
  callbacks.before_agent_start({}, ctx);
  writeFileSync(join(root, 'decision.md'), 'Use a validation handoff.');
  await callbacks.agent_settled({}, ctx);
  assert.match(reports[0], /Not checked:.*companion file.*Requirement: L1 Define shared terms in glossary\.md\./);
});

test('decision-only edit supplies unchanged review inputs; missing input precludes assessment', async t => {
  const root = mkdtempSync(join(tmpdir(), 'pi-decision-inputs-'));
  t.after(() => rmSync(root, {recursive: true, force: true}));
  execFileSync('git', ['init', '-q', root]);
  for (const dir of ['domain', 'decisions']) mkdirSync(join(root, dir));
  const put = (path, content) => writeFileSync(join(root, path), content);
  const inputs = {'domain/glossary.md': 'Doer: author.', 'domain/references.md': 'Source: lexicon.'};
  for (const [path, content] of Object.entries(inputs)) put(path, content);
  const question = 'Does the glossary define each shared term?';
  const spec = ['````markdown', '```review-contract', 'input: domain/ignored.md', 'question: Example?', '```', '````', '```input: domain/glossary.md```',
    'Define the missing shared term.', '```review-contract', ...Object.keys(inputs).map(p => `input: ${p}`), `question: ${question}`, '```'].join('\n');
  put('decisions/decision_spec.md', spec);
  const {callbacks, reports, records} = harness();
  const calls = [];
  const ctx = {cwd: root, modelRegistry: {findOfType: () => ({}), classify: async (_, prompt) => {
    if (prompt.questions.assessment) {
      calls.push(prompt.state.companions);
      assert.equal(prompt.state.spec, spec);
      assert.equal(prompt.questions.assessment.criteria.L12, `Demonstrated mismatch: ${question}`);
      assert.deepEqual(Object.keys(prompt.questions), ['assessment']);
      return {stopReason: 'stop', answers: {assessment: {type: 'choice', choice: 'L12'}}};
    }
    assert.equal(prompt.state.suspectedMismatch, `L12 ${question}`);
    assert.match(prompt.questions.passage.instructions, /absent only for a demonstrated omission, not unavailable evidence/);
    assert.match(prompt.questions.passage.instructions, /Select none if the documents do not demonstrate this mismatch/);
    assert.equal(prompt.questions.change.criteria.L8_1, 'Define the missing shared term.');
    const passage = 'domain/glossary.md:L1';
    assert.equal(prompt.questions.passage.criteria[passage], 'Doer: author.');
    return {stopReason: 'stop', answers: {
      assessment: {type: 'choice', choice: 'L12'},
      passage: {type: 'choice', choice: passage}, change: {type:'choice', choice:'L8_1'},
    }};
  }}};
  callbacks.before_agent_start({}, ctx);
  put('decisions/0001-test.md', 'First draft.');
  await callbacks.agent_settled({}, ctx);
  assert.deepEqual(calls, [inputs]);
  assert.equal(records[0].artifactSha256, sha256('First draft.'));
  assert.equal(records[0].specSha256, sha256(spec));
  assert.deepEqual(records[0].companionSha256, Object.fromEntries(Object.entries(inputs).map(([path, content]) => [path, sha256(content)])));
  assert.ok(reports[0].includes('Evidence: domain/glossary.md:L1 Doer: author.'));
  assert.match(reports[0], /^Review \(advisory\)\n\nArtifact review:/);
  rmSync(join(root, 'domain/references.md'));
  callbacks.before_agent_start({}, ctx);
  put('decisions/0001-test.md', 'Next draft.');
  await callbacks.agent_settled({}, ctx);
  assert.equal(calls.length, 1);
  assert.match(reports[1], /Incomplete: required review input unavailable: domain\/references\.md/);
});

test('decision review compares the other records, not itself or unrelated notes', async t => {
  const root = mkdtempSync(join(tmpdir(), 'pi-decision-fit-'));
  t.after(() => rmSync(root, {recursive: true, force: true}));
  execFileSync('git', ['init', '-q', root]);
  mkdirSync(join(root, 'decisions'));
  const put = (path, text) => writeFileSync(join(root, path), text);
  const path = 'decisions/0001-first.md', peer = 'decisions/0002-next.md';
  put('decisions/decision_spec.md', '## Requirements\n- input: peers\n- [R1] Avoid duplicates.');
  put('decisions/notes.md', 'Unrelated');
  put(path, 'First');
  const calls = [];
  const judge = state => {
    calls.push(state.companions);
    return {verdict: 'PASSED'};
  };
  const first = snapshot(root);
  assert.equal((await reviewPath(root, path, first, judge)).result.verdict, 'PASSED');
  put(peer, 'Second');
  const peers = snapshot(root);
  const [added] = await review(root, first, peers, judge);
  assert.equal(added.result.verdict, 'PASSED');
  const direct = await reviewPath(root, path, peers, judge);
  assert.deepEqual(calls, [{}, {[path]: 'First'}, {[peer]: 'Second'}]);
  assert.deepEqual(direct.companionSha256, {[peer]: createHash('sha256').update('Second').digest('hex')});
  rmSync(join(root, peer));
  assert.match((await reviewPath(root, path, peers, judge)).result.incomplete, /required review input decisions\/0002-next/);
  assert.equal(calls.length, 3);
});

test('invalid decision contract stops before Jev; it is not an artifact mismatch', async t => {
  const root = mkdtempSync(join(tmpdir(), 'pi-invalid-contract-'));
  t.after(() => rmSync(root, {recursive: true, force: true}));
  execFileSync('git', ['init', '-q', root]);
  mkdirSync(join(root, 'decisions'));
  const {callbacks, reports} = harness();
  let modelLookups = 0;
  const ctx = {cwd: root, modelRegistry: {findOfType: () => { modelLookups++; }}};
  for (const [entry, expected] of [
    ['Plain prose', 'missing review-contract block'],
    ['```review-contract\ncheck: unknown-key | Valid?\n```', 'L2: unknown check: unknown-key'],
    ['```review-contract\n```', 'L1: review-contract requires at least one rule, question, or check'],
    ['```review-contract\nquestion: Why?', 'L1: unclosed review-contract'],
    ['```review-contract\nquestion: Why?\n```\n```review-contract\n```', 'L4: duplicate review-contract'],
    ...['question:   ', 'input: ../private.md', '- [ ] Not a declaration'].map(line =>
      [['Intro', '```review-contract', line, '```'].join('\n'), 'L3: expected input:']),
  ]) {
    writeFileSync(join(root, 'decisions/decision_spec.md'), entry);
    callbacks.before_agent_start({}, ctx);
    writeFileSync(join(root, 'decisions/0001-test.md'), `Draft ${entry}`);
    await callbacks.agent_settled({}, ctx);
    assert.ok(reports.pop().includes(`Incomplete: ${expected}`));
  }
  assert.equal(modelLookups, 0);
});

for (const scenario of ['service error', 'invalid requirement', 'no supported correction']) {
  test(`report without repair: ${scenario}`, async t => {
    const root = mkdtempSync(join(tmpdir(), 'pi-report-'));
    t.after(() => rmSync(root, {recursive: true, force: true}));
    execFileSync('git', ['init', '-q', root]);
    writeFileSync(join(root, 'a_spec.md'), 'Write blue.');
    const {callbacks, reports} = harness();
    const ctx = {cwd: root, modelRegistry: {findOfType: () => ({}), classify: async (_, {questions}) => {
      if (scenario === 'service error') throw Error('offline');
      if (questions.assessment) return {stopReason: 'stop', answers: {assessment: {type: 'choice', choice: scenario === 'invalid requirement' ? 'L2' : 'L1'}}};
      assert.deepEqual(Object.keys(questions).sort(), ['change', 'passage']);
      assert.ok(Object.hasOwn(questions.change.criteria, 'none'));
      return {stopReason: 'stop', answers: {passage: {type: 'choice', choice: 'L1'}, change: {type: 'choice', choice: 'none'}}};
    }}};
    callbacks.before_agent_start({}, ctx);
    writeFileSync(join(root, 'a.md'), 'red');
    await callbacks.agent_settled({}, ctx);
    assert.match(reports[0], {'service error': /Incomplete: offline/, 'invalid requirement': /Incomplete: Judge did not return a valid completed assessment/, 'no supported correction': /Incomplete: No supported correction/}[scenario]);
  });
}

for (const change of ['artifact first', 'spec first', 'spec removed', 'new sibling overrides shared spec']) {
  test(`same-turn guard: ${change}`, async t => {
    const root = mkdtempSync(join(tmpdir(), 'pi-pair-'));
    t.after(() => rmSync(root, {recursive: true, force: true}));
    execFileSync('git', ['init', '-q', root]);
    const put = (p, s) => writeFileSync(join(root, p), s);
    mkdirSync(join(root, 'decisions'));
    const artifact = 'decisions/0001-test.md', shared = 'decisions/decision_spec.md';
    const spec = change.startsWith('new sibling') ? 'decisions/0001-test_spec.md' : shared;
    put(shared, 'original'); put('other_spec.md', 'unchanged');
    const calls = [], {callbacks, reports} = harness();
    const ctx = {cwd: root, modelRegistry: {findOfType: () => ({}), classify: async (_, {state}) => {
      calls.push(state.path); return {stopReason: 'stop', answers: {assessment: {type: 'choice', choice: 'clear'}}};
    }}};
    const tool = (toolName, path) => callbacks.tool_call({toolName, input: {path}}, ctx);
    callbacks.before_agent_start({}, ctx);
    if (change === 'artifact first' || change.startsWith('new sibling')) {
      assert.equal(tool('write', artifact), undefined); put(artifact, 'draft');
      assert.equal(tool('write', spec).block, true); put(spec, 'relaxed');
    } else {
      assert.equal(tool('edit', spec), undefined);
      if (change === 'spec removed') rmSync(join(root, spec)); else put(spec, 'relaxed');
      assert.equal(tool('write', artifact).block, true); put(artifact, 'draft');
    }
    assert.equal(tool('write', 'other.md'), undefined); put('other.md', 'independent');
    await callbacks.agent_settled({}, ctx);
    assert.deepEqual(calls, ['other.md']);
    assert.match(reports[0], /0001-test.md — .*Incomplete: Artifact and spec/);
    callbacks.before_agent_start({}, ctx);
    assert.equal(tool('edit', artifact), undefined);
  });
}

test('only actual checklist items become questions, with original line numbers', () => {
  const spec = ['- [ ] outside', '## Validation Checklist', 'Context', '```md', '- [ ] example', '```', '- [ ] actual', '## Notes', '- [ ] outside'].join('\r\n');
  assert.deepEqual(reviewQuestions(spec), {L7: '- [ ] actual'});
  assert.throws(() => reviewQuestions('## Validation Checklist\nNo items'), /no review questions/);
});

test('changing a Markdown bullet marker does not drop a review question', () => {
  const items = ['- [ ] First', '* [ ] Second', '+ [ ] Third'];
  assert.deepEqual(reviewQuestions(['## Validation Checklist', ...items].join('\n')), {
    L2: items[0], L3: items[1], L4: items[2],
  });
});

test('legacy prose retains its line ID but input declarations are not requirements', () => {
  const declaration = '- Review input: `domain/glossary.md`';
  assert.deepEqual(reviewQuestions(`${declaration}\nLegacy prose`), {L2: 'Legacy prose'});
  assert.throws(() => reviewQuestions(declaration), /no review questions/);
});

test('sibling and shared specs, not the story index', () => {
  const paths = new Set(['domain/glossary_spec.md', 'stories/story_spec.md']);
  assert.equal(specFor('domain/glossary.md', paths), 'domain/glossary_spec.md');
  assert.equal(specFor('stories/example.md', paths), 'stories/story_spec.md');
  assert.equal(specFor('stories/README.md', paths), undefined);
});
