import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { BACKGROUND_CONTEXT as ctx } from '@earendil-works/pi-roam/v1';
import { deployment, discover, query } from './roam.ts';
import { repository } from './repo.ts';

test('Only live local read access to this factory lets a session retrieve its notes', async () => {
  const d = await deployment();
  const repo = repository();
  const other = repository();
  process.env.FACTORY_CHECKOUT = repo.root;
  const question = 'Which Daytona version for Roam experiments?';
  try {
    const running = await d.open(repo.root);
    assert.match(await discover(running) ?? '', /before asking a person/i);
    await running.reload(ctx);
    const fresh = await d.open(join(repo.root, 'notebook'));
    const wrong = await d.open(other.root);
    const nowhere = await d.open();
    try {
      for (const session of [running, fresh]) {
        assert.match(await discover(session) ?? '', /before asking a person/i);
        const reply = await query(session, question);
        assert.ok(reply && !reply.isError, reply?.text);
        assert.match(reply.text, /Daytona v2/);
      }
      const blocked = await query(wrong, question);
      assert.ok(blocked && !blocked.isError, blocked?.text);
      assert.deepEqual(JSON.parse(blocked.text).reports, ['current', 'main'].map(role => ({ sources: [role], status: 'unavailable' })));
      assert.deepEqual(JSON.parse(blocked.text).hits, []);
      await d.withdraw(running);
      await d.withdraw(fresh);
      for (const session of [running, fresh, nowhere]) {
        const reply = await query(session, question);
        assert.ok(reply?.isError, reply?.text);
        assert.doesNotMatch(reply.text, /Daytona v2|[a-f0-9]{40}/);
        assert.deepEqual(session.errors, []);
      }
      assert.equal(repo.git('status', '--porcelain'), '');
    } finally { await Promise.all([wrong, fresh, running, nowhere].map(h => h.close(ctx))); }
  } finally {
    await d.close();
    repo.close();
    other.close();
  }
});
