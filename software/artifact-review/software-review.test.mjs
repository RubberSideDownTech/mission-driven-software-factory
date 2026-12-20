import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import register from '../../.pi/extensions/artifact-review.ts';

function workspace(t) {
  const root = mkdtempSync(join(tmpdir(), 'pi-software-test-'));
  t.after(() => rmSync(root, {recursive: true, force: true}));
  execFileSync('git', ['init', '-q', root]);
  mkdirSync(join(root, 'software'));
  mkdirSync(join(root, '.pi/extensions'), {recursive: true});
  const put = (path, content) => writeFileSync(join(root, path), content);
  put('software/review_spec.md', 'Understand the change.');
  return {root, put};
}

function session(root) {
  const hooks = {}, reports = [], judged = [], records = [], notices = [];
  register({registerCommand() {}, appendEntry(type, data) { if (type === 'software-review') records.push(data); }, on: (k, f) => { hooks[k] = f; }, sendMessage: (message, options) => {
    assert.equal(options.triggerTurn, false);
    assert.equal(message.display, true);
    reports.push(message.content);
  }});
  const ctx = {cwd: root, hasUI: true, ui: {notify: text => notices.push(text)}, modelRegistry: {findOfType: () => ({}), classify: async (_, {state}) => {
    judged.push(state.artifact); return {stopReason: 'stop', answers: {assessment: {type: 'choice', choice: 'clear'}}};
  }}};
  return {hooks, ctx, reports, judged, records, notices};
}

test('a guard continuation produces no intermediate report; artifact review sees the final change', async t => {
  const {root, put} = workspace(t);
  const path = '.pi/extensions/example.ts';
  put(path, 'preexisting dirty version\n');
  put('software/unrelated.js', 'unrelated draft');
  put('decision_spec.md', 'Explain the tradeoff.');
  const {hooks, ctx, reports, judged, records, notices} = session(root);
  const globalModules = execFileSync('npm', ['root', '-g'], {encoding: 'utf8'}).trim();
  const {discoverAndLoadExtensions} = await import(join(globalModules, '@earendil-works/pi-coding-agent/dist/index.js'));
  const guardPath = fileURLToPath(new URL('../../.pi/extensions/comment-check.ts', import.meta.url));
  const emptyDir = join(root, 'empty-config'); mkdirSync(emptyDir);
  const {extensions, errors} = await discoverAndLoadExtensions([guardPath], emptyDir, emptyDir);
  assert.deepEqual(errors, []);
  const guard = extensions.find(e => e.path === guardPath).handlers;
  hooks.before_agent_start({prompt: 'private conversation'}, ctx);
  await guard.get('before_agent_start')[0]({}, ctx);
  put(path, '// intermediate'); put('decision.md', 'intermediate');
  await hooks.agent_before_settle?.({entries: [], continue: false}, ctx);
  const boundary = () => guard.get('agent_before_settle')[0]({entries: []}, ctx);
  assert.equal((await boundary()).continue, true);
  hooks.before_agent_start({}, ctx);
  assert.deepEqual([reports, records, judged], [[], [], []]);
  put(path, 'new version\n'); put('decision.md', 'corrected tradeoff');
  assert.equal(await boundary(), undefined);
  await hooks.agent_settled({aborted: false}, ctx);
  assert.deepEqual(judged, ['corrected tradeoff']);
  assert.deepEqual(notices, []);
  assert.equal(reports.length, 1);
  assert.match(reports[0], /Artifact review:\n✓ decision\.md\n\n1 passed · 0 failed · 0 incomplete/);
  assert.doesNotMatch(reports[0], /Software review/);
  assert.deepEqual(records, []);
  assert.equal(readFileSync(join(root, path), 'utf8'), 'new version\n');
  hooks.before_agent_start({}, ctx); put(path, 'aborted draft');
  await hooks.agent_settled({aborted: true}, ctx);
  hooks.before_agent_start({}, ctx); await hooks.agent_settled({}, ctx);
  assert.equal(reports.length, 1); assert.deepEqual(records, []);
});

test('software and extension changes settle silently without starting a reviewer', async t => {
  const {root, put} = workspace(t);
  const {hooks, ctx, reports, judged, records, notices} = session(root);
  let traceRequests = 0;
  ctx.sessionManager = {getSessionFile() { traceRequests++; }};
  hooks.before_agent_start({}, ctx);
  put('software/example.js', 'export const updated = true;');
  put('.pi/extensions/example.ts', 'export const updated = true;');
  for (const path of ['software/example.md', 'software/example_spec.md']) {
    assert.equal(await hooks.tool_call({toolName: 'write', input: {path}}, ctx), undefined);
    put(path, 'Usage');
  }
  await hooks.agent_settled({}, ctx);
  assert.equal(traceRequests, 0);
  assert.deepEqual({reports, judged, records, notices}, {reports: [], judged: [], records: [], notices: []});
});
