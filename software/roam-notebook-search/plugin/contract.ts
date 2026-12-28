import { admin, obj, str, viewer } from '@earendil-works/pi-roam/v1';
import { AgentTools } from '@earendil-works/pi-roam/v1/harness';
import { notebook } from './plugin.ts';

export const messages = notebook.messages({
  en: {
    title: 'Factory notebook',
    folder: 'Trusted local Git worktree root (absolute, canonical path)',
    missing: 'Enter the absolute path of the authorized worktree.',
    read: 'See the notebook root',
    use: 'Search the notebook',
    hidden: 'Agents here cannot search this notebook.',
  },
});

export const Notebook = notebook.thing('tools', {
  implements: AgentTools,
  version: 1,
  make: { atLeast: admin, for: 'people' },
  placeAtLeast: admin,
  override: true,
  input: obj({ root: str({ min: 1, max: 4096 }) }),
  state: { root: str() },
  methods: {},
  ticks: {
    read: { label: messages.message('read'), gives: ['root'], atLeast: viewer },
    use: { label: messages.message('use'), gives: ['read'], atLeast: viewer, for: 'agents' },
  },
});
