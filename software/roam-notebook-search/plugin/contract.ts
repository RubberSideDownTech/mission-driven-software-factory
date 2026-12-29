import { agentTool } from '@earendil-works/pi-roam/v1';
import { notebook } from './plugin.ts';

export const toolName = agentTool(notebook.id('tools'), 'search');
