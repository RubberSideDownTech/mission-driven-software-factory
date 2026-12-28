import { agentTool, BACKGROUND_CONTEXT as ctx } from '@earendil-works/pi-roam/v1';
import { ThisDevice } from '@earendil-works/pi-roam/v1/environments';
import { makeThing, Things } from '@earendil-works/pi-roam/v1/server';
import { builtInPlugin, ids, owner, TEST_MODEL_PROVIDER, testHarness, testServer, thingsStore, type TestHarness } from '@earendil-works/pi-roam/v1/testing';
import { fauxAssistantMessage, fauxToolCall } from '@earendil-works/pi-roam/v1/worker';
import { Notebook } from '../plugin/contract.ts';

export const name = agentTool(Notebook.name, 'search');

export async function deployment() {
  const server = await testServer({ plugins: ['plugin', TEST_MODEL_PROVIDER] }, ctx);
  const store = await thingsStore(server.host, ctx);
  const by = await owner(server, ctx);
  const device = (await store.placesIn(store.pi, ctx)).find(row => row.kind === ThisDevice.name)!;
  return {
    server, store,
    open: (root: string) => testHarness(server, {
      plugins: ['plugin', builtInPlugin('environments')],
      location: { machine: ids.thing(device.thing, ThisDevice), folder: ids.folder(root) },
    }, ctx),
    enable: (root: string, workspace = store.pi) => server.host.root(async context => {
      const { thing } = await makeThing(await context.get(Things, {}), Notebook, {
        workspace, name: 'Notebook', input: { root }, by: { kind: 'person', person: by.person },
      }, context);
      return thing;
    }, ctx),
    close: () => server.close(ctx),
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
