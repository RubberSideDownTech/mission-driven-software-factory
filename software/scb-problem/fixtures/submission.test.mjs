import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import stageArchiveLine from './stage-archive-line.cjs';
import pin from './submission-pin.json' with { type: 'json' };

test('the standalone launcher verifies the pinned synthetic bytes before extracting', t => {
  const root = mkdtempSync(join(tmpdir(), 'archive-line-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const submission = stageArchiveLine(root);
  assert.equal(createHash('sha256').update(submission).digest('hex'), pin.sha256);

  function launch(attemptId) {
    const cwd = join(root, attemptId);
    mkdirSync(cwd, { mode: 0o700 });
    writeFileSync(join(cwd, 'request.json'), JSON.stringify({
      version: 1, attemptId, assets: [], requirements: '', startingFiles: [],
    }));
    return spawnSync(join(root, 'launch'), [cwd], { cwd, encoding: 'utf8', env: { PATH: process.env.PATH } });
  }

  const valid = launch('clean');
  assert.equal(valid.status, 0, valid.stderr);
  assert.equal(JSON.parse(readFileSync(join(root, 'clean/result.json'))).status, 'completed');

  submission[submission.length - 1] ^= 1;
  writeFileSync(join(root, 'submission.tar'), submission);
  const altered = launch('altered');
  assert.equal(altered.status, 1);
  assert.match(altered.stderr, /ERR_ASSERTION/);
  assert.ok(altered.stderr.includes(pin.sha256));
  assert.equal(existsSync(join(root, 'altered/output')), false);
});
