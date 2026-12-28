import { defineFacet, str } from '@earendil-works/pi-roam/v1';
import { thingServer } from '@earendil-works/pi-roam/v1/server';
import { Notebook } from './contract.ts';
import { notebook } from './plugin.ts';

const Root = notebook.thingValue(Notebook, 'root', { version: 1, schema: str(), empty: '' });

export default defineFacet((host) => {
  thingServer(host, Notebook, {
    values: [Root],
    making: async ({ thing, input }, ctx) => { await Root.start(thing, input.root, ctx); },
    implement: ({ self, thing }) => ({ root: () => Root.at(self, thing).value }),
  });
});
