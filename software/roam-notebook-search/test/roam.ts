import { BACKGROUND_CONTEXT as ctx } from '@earendil-works/pi-roam/v1';
import { ThisDevice } from '@earendil-works/pi-roam/v1/environments';
import { builtInPlugin, ids, owner, TEST_MODEL_PROVIDER, testHarness, testServer, thingsStore, type TestHarness } from '@earendil-works/pi-roam/v1/testing';
import { fauxAssistantMessage, fauxToolCall } from '@earendil-works/pi-roam/v1/worker';
import { toolName as name } from '../plugin/contract.ts';

export { name };

export async function deployment(source = 'plugin') {
  const server = await testServer({ plugins: [source, TEST_MODEL_PROVIDER] }, ctx);
  const store = await thingsStore(server.host, ctx);
  const device = (await store.placesIn(store.pi, ctx)).find(row => row.kind === ThisDevice.name)!;
  const original = process.env.FACTORY_CHECKOUT;
  return {
    server,
    open: (root?: string, plugin = true) => testHarness(server, {
      plugins: [...(plugin ? [source] : []), builtInPlugin('environments'), builtInPlugin('tools')],
      location: root ? { machine: ids.thing(device.thing, ThisDevice), folder: ids.folder(root) } : undefined,
    }, ctx),
    withdraw: async (session: TestHarness) => {
      const coding = (await store.placesIn(store.pi, ctx)).find(row => String(row.kind) === 'pi.tools.coding')!;
      const by = await owner(server, ctx);
      await store.make({ workspace: session.workspace, kind: coding.kind, name: 'No read',
        input: { disabled: ['read'] }, by: { kind: 'person', person: by.person } }, ctx);
    },
    close: async () => {
      if (original === undefined) delete process.env.FACTORY_CHECKOUT;
      else process.env.FACTORY_CHECKOUT = original;
      await server.close(ctx);
    },
  };
}

export async function query(session: TestHarness, question: string) {
  session.respond([
    fauxAssistantMessage([fauxToolCall(name, { question })], { stopReason: 'toolUse' }),
    fauxAssistantMessage('received'),
  ]);
  await session.ask(question, ctx);
  return session.results().at(-1);
}

export async function discover(session: TestHarness) {
  let description: string | undefined;
  session.respond([({ messages }) => {
    for (const msg of messages) {
      if (msg.role !== "system") continue;
      if (msg.toolsRemoved?.some(t => t.name === name)) description = undefined;
      for (const tool of msg.toolsAdded ?? []) if (tool.name === name) description = tool.description;
    }
    return fauxAssistantMessage('ready');
  }]);
  await session.ask('Hello', ctx);
  return description;
}
