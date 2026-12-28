import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BACKGROUND_CONTEXT as ctx } from '@earendil-works/pi-roam/v1';
import { deployment, discover, query } from './roam.ts';
import { repository } from './repo.ts';

test('A running and a new session can use an inherited grant only at its authorized root', async () => {
  const d = await deployment();
  const repo = repository();
  const other = repository();
  try {
    const running = await d.open(repo.root);
    assert.equal(await discover(running), undefined);
    const grant = await d.enable(repo.root);
    const fresh = await d.open(repo.root);
    const wrong = await d.open(other.root);
    try {
      for (const session of [running, fresh, wrong]) {
        await session.held(grant, x => x.granted.has('use'), ctx);
        assert.match(await discover(session) ?? '', /before asking a person/i);
        const result = await query(session, 'Which Daytona version for Roam experiments?');
        assert.ok(result);
        if (session === wrong) {
          assert.ok(result.isError);
          assert.doesNotMatch(result.text, /Daytona v2/);
        } else {
          assert.equal(result.isError, false, result.text);
          assert.match(result.text, /Daytona v2/);
        }
        assert.deepEqual(session.errors, []);
      }
      await d.store.remove({ workspace: d.store.pi, thing: grant }, ctx);
      const after = await d.open(repo.root);
      try {
        assert.equal(await discover(after), undefined);
        assert.equal(await discover(running), undefined);
        assert.equal(repo.git('status', '--porcelain'), '');
      } finally { await after.close(ctx); }
    } finally { await Promise.all([wrong, fresh, running].map(h => h.close(ctx))); }
  } finally {
    await d.close();
    repo.close();
    other.close();
  }
});
