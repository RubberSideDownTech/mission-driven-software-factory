import assert from 'node:assert/strict';
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { BACKGROUND_CONTEXT as ctx, until, withAbortSignal } from '@earendil-works/pi-roam/v1';
import { deployment, discover, query } from './roam.ts';
import { repository } from './repo.ts';

test('an open session gains and loses the tool with the plugin, without restarting', async t => {
  const repo = repository();
  t.after(repo.close);
  const source = mkdtempSync(join(tmpdir(), 'rollout-'));
  t.after(() => rmSync(source, { recursive: true, force: true }));
  const anchor = join(source, 'plugins/anchor');
  const target = join(source, 'plugins/notebook');
  mkdirSync(anchor, { recursive: true });
  writeFileSync(join(source, 'package.json'), JSON.stringify({ chord: { plugins: ['plugins/*'] } }));
  writeFileSync(join(anchor, 'plugin.json'), JSON.stringify({
    name: 'fixture.anchor', title: 'Anchor', description: 'Keep the test source loaded during rollout.', version: '1.0.0',
  }));
  writeFileSync(join(anchor, 'worker.ts'), `import { defineFacet } from '@earendil-works/pi-roam/v1';
    export default defineFacet(() => {});`);
  const app = await deployment(source);
  process.env.FACTORY_CHECKOUT = repo.root;
  const running = await app.open(repo.root);
  async function update() {
    await until(app.server.plugins, state => state.set, withAbortSignal(AbortSignal.timeout(5000), ctx));
    await app.server.apply(ctx);
    await running.reload(ctx);
  }
  try {
    assert.equal(await discover(running), undefined);
    cpSync('plugin', target, { recursive: true });
    await update();
    assert.match(await discover(running) ?? '', /before asking a person/i);
    const reply = await query(running, 'Which Daytona version for Roam experiments?');
    assert.ok(reply && !reply.isError, reply?.text);
    assert.match(reply.text, /Daytona v2/);
    rmSync(target, { recursive: true });
    await update();
    assert.equal(await discover(running), undefined);
    assert.deepEqual(running.errors, []);
    assert.equal(repo.git('status', '--porcelain'), '');
  } finally {
    await running.close(ctx);
    await app.close();
  }
});
