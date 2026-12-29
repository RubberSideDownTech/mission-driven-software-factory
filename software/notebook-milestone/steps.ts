import { After, Given, Then, When, setDefaultTimeout } from '@cucumber/cucumber';
import { BACKGROUND_CONTEXT as ctx } from '@earendil-works/pi-roam/v1';
import { ThisDevice } from '@earendil-works/pi-roam/v1/environments';
import {
  builtInPlugin, ids, TEST_MODEL_PROVIDER, testHarness, testServer, thingsStore,
  type TestHarness, type TestServer,
} from '@earendil-works/pi-roam/v1/testing';
import { fauxAssistantMessage } from '@earendil-works/pi-roam/v1/worker';
import assert from 'node:assert/strict';
import { cpSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

setDefaultTimeout(30000);
const skill = '.agents/skills/research-handoff/SKILL.md';
let root: string;
let server: TestServer | undefined;
let session: TestHarness | undefined;
let offered: string | undefined;

Given(/^a factory research session in the (worktree root|project subfolder) with project skills enabled$/, async (folder: string) => {
  root = mkdtempSync(join(tmpdir(), 'handoff-'));
  mkdirSync(join(root, '.git'));
  mkdirSync(join(root, 'research'));
  cpSync('../../' + skill, join(root, skill));
  server = await testServer({ plugins: [TEST_MODEL_PROVIDER] }, ctx);
  const store = await thingsStore(server.host, ctx);
  const device = (await store.placesIn(store.pi, ctx)).find(row => row.kind === ThisDevice.name);
  assert.ok(device);
  session = await testHarness(server, {
    plugins: [builtInPlugin('environments'), builtInPlugin('tools'), builtInPlugin('prompt')],
    location: {
      machine: ids.thing(device.thing, ThisDevice),
      folder: ids.folder(folder === 'worktree root' ? root : join(root, 'research')),
    },
  }, ctx);
});

When(/^the team (?:reports|asks) "([^"]+)"$/, async (message: string) => {
  assert.ok(session);
  offered = undefined;
  session.respond([({ messages }) => {
    for (const m of messages) {
      if (m.role === 'system' && m.sections?.skills !== undefined) offered = m.sections.skills ?? undefined;
    }
    return fauxAssistantMessage('Received.');
  }]);
  await session.ask(message, ctx);
});

Then('the agent sees the decision, record and deferral question before responding', () => {
  assert.ok(offered);
  const entry = offered.match(/<skill>[\s\S]*?<\/skill>/g)?.find(s => s.includes('<name>research-handoff</name>'));
  assert.ok(entry);
  assert.ok(entry.includes('<location>' + join(root, skill) + '</location>'));
  assert.match(entry, /Which observation changes the next decision\?/);
  assert.match(entry, /Where is it recorded, or why defer it and what should trigger revisiting it\?/);
});

After(async () => {
  await session?.close(ctx);
  await server?.close(ctx);
  session = server = undefined;
  rmSync(root, { recursive: true, force: true });
});
