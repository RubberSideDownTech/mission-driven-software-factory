import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const gate = fileURLToPath(new URL('./check-publication.mjs', import.meta.url));

function checkout(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'publication-test-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const env = { PATH: process.env.PATH, HOME: cwd, GIT_CONFIG_NOSYSTEM: '1' };
  const git = (...args) => execFileSync('git', args, { cwd, env });
  git('init', '-q');
  return {
    git, cwd, env,
    stage(path, text) {
      const file = join(cwd, path);
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, text);
      git('add', '-f', '--', path);
      return file;
    },
    check() {
      const result = spawnSync(process.execPath, [gate], { cwd, env, encoding: 'utf8' });
      assert.ifError(result.error);
      assert.equal(result.signal, null);
      return result;
    },
  };
}

for (const path of ['notebook/evidence/observations.md', '.factory-traces/ask/request.txt',
  'trial/attempt.json', 'trial/measurement.json', 'case/checkpoint_2.md', 'checkpoint_3/input.txt', 'case/checkpoint-requirements.md',
  'case/report.json', 'case/evaluation.json', 'case/problem-run.json', 'case/verdict.json', 'case/run-results.json']) {
  test(`publication rejects the staged path ${path}`, t => {
    const repo = checkout(t);
    repo.stage(path, '{}');
    const { status, stderr } = repo.check();
    assert.equal(status, 1);
    assert.ok(stderr.includes(`Error: Review excluded path or unsupported index entry: "${path}"`), stderr);
  });
}

test('a staged parameterized test name is rejected even after editing the working file', t => {
  const repo = checkout(t);
  const marker = ['test_synthetic', '[example]'].join('');
  const path = repo.stage('notes.md', marker);
  writeFileSync(path, 'clean');
  const { status, stderr } = repo.check();
  assert.equal(status, 1);
  assert.match(stderr, /Error: Review possible private material in "notes.md"/);
  assert.ok(!stderr.includes(marker));
});

test('nearby public paths and ordinary test references pass the full scanner', t => {
  const repo = checkout(t);
  repo.stage('case/checkpoint_2-summary.md', 'test_synthetic');
  repo.stage('case/report-schema.json', '{}');
  repo.stage('case/checkpoint_examples/notes.md', 'test_synthetic [example]');
  const { status, stdout, stderr } = repo.check();
  assert.equal(status, 0, stderr);
  assert.match(stdout, /Checked 3 indexed files/);
});

test('push checks every outgoing commit without disturbing the staged tree', t => {
  const repo = checkout(t);
  const { git, cwd, env } = repo;
  const hook = fileURLToPath(new URL('../.githooks/pre-push', import.meta.url));
  const push = (...updates) => spawnSync(hook, [], {
    cwd, env, encoding: 'utf8',
    input: updates.map(([tip, base]) => `refs/heads/local ${tip} refs/heads/remote ${base}\n`).join(''),
  });
  function commit() {
    git('-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', 'commit', '-qm', 'Fixture');
    return git('rev-parse', 'HEAD').toString().trim();
  }

  for (const file of ['check-publication-range.sh', 'check-publication.mjs']) {
    repo.stage('software/' + file, readFileSync(new URL(file, import.meta.url)));
  }
  const base = commit();
  const zero = '0'.repeat(base.length);
  repo.stage('report.json', '{}');
  const blocked = commit();
  git('rm', '-q', 'report.json');
  const clean = commit();
  repo.stage('report.json', 'not committed');
  const before = git('write-tree');

  const allowed = push([zero, base], [base, zero]);
  assert.equal(allowed.status, 0, allowed.stderr);
  assert.match(allowed.stdout, /Checked 2 indexed files/);

  const update = push([clean, blocked]);
  assert.equal(update.status, 0, update.stderr);
  assert.match(update.stdout, /Checked 2 indexed files/);

  for (const previous of [base, zero]) {
    const result = push([base, zero], [clean, previous]);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Review excluded path/);
    assert.ok(result.stderr.includes(blocked), result.stderr);
  }
  assert.deepEqual(git('write-tree'), before);
});
