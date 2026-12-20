import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const globalModules = execFileSync('npm', ['root', '-g'], {encoding: 'utf8'}).trim();
const { discoverAndLoadExtensions } = await import(join(globalModules, '@earendil-works/pi-coding-agent/dist/index.js'));
const extensionPath = fileURLToPath(new URL('../../.pi/extensions/comment-check.ts', import.meta.url));

test('the standalone human-only guard blocks edits and writes but allows reads', async t => {
  const cwd = await mkdtemp(join(tmpdir(), 'pi-readme-'));
  t.after(() => rm(cwd, {recursive: true, force: true}));
  const path = fileURLToPath(new URL('../../.pi/extensions/human-only-file-guard.ts', import.meta.url));
  const {extensions, errors} = await discoverAndLoadExtensions([path], cwd, cwd);
  assert.deepEqual(errors, []);
  const hook = extensions.find(e => e.path === path).handlers.get('tool_call')[0];
  const call = (toolName, path) => hook({toolName, input: {path}}, {cwd});
  for (const name of ['README.md', 'AGENTS.md', 'spec_spec.md']) {
    await writeFile(join(cwd, name), 'original');
    const alias = `alias-${name}`;
    await symlink(name, join(cwd, alias));
    for (const target of [name, `nested/${name}`, `@${name}`, alias]) {
      for (const tool of ['edit', 'write']) {
        const decision = await call(tool, target);
        assert.equal(decision.block, true);
        assert.match(decision.reason, /ask a human/);
      }
    }
    assert.equal(await call('read', name), undefined);
  }
  assert.equal(await call('write', 'notes.md'), undefined);
  assert.equal(await call('edit', 'decisions/decision_spec.md'), undefined);
});

test('Pi checks the complete edit before saving and reports shell changes at settle', async t => {
  const cwd = await mkdtemp(join(tmpdir(), 'pi-comments-'));
  t.after(() => rm(cwd, {recursive: true, force: true}));
  execFileSync('git', ['init', '-q'], {cwd});
  const {extensions, errors} = await discoverAndLoadExtensions([extensionPath], cwd, cwd);
  assert.deepEqual(errors, []);
  const extension = extensions.find(e => e.path === extensionPath);
  const call = (name, args) => extension.tools.get(name).definition.execute('test', args, undefined, undefined, {cwd});
  const event = name => extension.handlers.get(name)[0]({entries: []}, {cwd});
  const original = '/* legacy */\nconst value = 1;\n';
  await writeFile(join(cwd, 'a.ts'), original);
  await event('before_agent_start');
  await assert.rejects(call('write', {path: 'b.js', content: '// new'}), /b\.js:1/);
  await assert.rejects(readFile(join(cwd, 'b.js')), {code: 'ENOENT'});
  const edits = [{oldText: 'value = 1', newText: 'count = 1'}];
  await assert.rejects(call('edit', {path: 'a.ts', edits}), /a\.ts:1/);
  assert.equal(await readFile(join(cwd, 'a.ts'), 'utf8'), original);
  await call('edit', {path: 'a.ts', edits: [...edits, {oldText: '/* legacy */\n', newText: ''}]});
  await call('write', {path: 'script', content: '#!/bin/sh\necho "# literal"\n'});
  await writeFile(join(cwd, 'external.py'), 'x = 1 # explain\n');
  const failure = await event('agent_before_settle');
  assert.equal(failure.continue, true);
  assert.match(failure.entries[0].content, /external\.py:1/);
  assert.equal((await event('agent_before_settle')).continue, undefined);
  await call('write', {path: 'external.py', content: 'count = 1\n'});
  assert.equal(await event('agent_before_settle'), undefined);
});

test('only repository-root notebook runs bypass mutation and settle checks from a nested cwd', async t => {
  const root = await mkdtemp(join(tmpdir(), 'pi-notebook-'));
  t.after(() => rm(root, {recursive: true, force: true}));
  execFileSync('git', ['init', '-q'], {cwd: root});
  const cwd = join(root, 'software');
  await mkdir(cwd);
  const {extensions, errors} = await discoverAndLoadExtensions([extensionPath], cwd, cwd);
  assert.deepEqual(errors, []);
  const extension = extensions.find(e => e.path === extensionPath);
  const event = name => extension.handlers.get(name)[0]({entries: []}, {cwd});
  const call = (name, args) => extension.tools.get(name).definition.execute('test', args, undefined, undefined, {cwd});
  await event('before_agent_start');
  const archived = '../notebook/runs/example/submission.py';
  await call('write', {path: archived, content: '# original\n'});
  const edits = [{oldText: 'original', newText: 'retained'}];
  await call('edit', {path: archived, edits});
  assert.equal(await event('agent_before_settle'), undefined);
  for (const [path, content] of [['normal.ts', '// original'], ['notebook/runs/example.py', '# original'], ['../notebook/runs-old/example.ts', '// original'], ['../stories/evidence/example.ts', '// original']]) {
    await assert.rejects(call('write', {path, content}), /remove the comments/);
    await writeFile(join(cwd, path), content);
    await assert.rejects(call('edit', {path, edits}), /remove the comments/);
  }
  const alias = '../notebook/runs/example/alias.ts';
  await symlink(join(cwd, 'normal.ts'), join(cwd, alias));
  await assert.rejects(call('edit', {path: alias, edits}), /remove the comments/);
  const report = (await event('agent_before_settle')).entries[0].content;
  for (const path of ['software/normal.ts', 'software/notebook/runs/example.py', 'notebook/runs-old/example.ts', 'stories/evidence/example.ts']) assert.ok(report.includes(`${path}:1`));
  assert.ok(!report.includes('submission.py'));
});
