import type { ExtensionAPI } from '@earendil-works/pi-coding-agent';
import { lstat, realpath } from 'node:fs/promises';
import { homedir } from 'node:os';
import { basename, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

function toolPath(cwd: string, input: string) {
  const path = input.replace(/[\u00a0\u2000-\u200a\u202f\u205f\u3000]/g, ' ').replace(/^@/, '');
  if (path.startsWith('file://')) return fileURLToPath(path);
  if (path.startsWith('~/')) return resolve(homedir(), path.slice(2));
  return resolve(cwd, path);
}

const humanOnlyFiles = new Set(['readme.md', 'agents.md', 'spec_spec.md']);
const isHumanOnly = (path: string) => humanOnlyFiles.has(basename(path).toLowerCase());

export default function (pi: ExtensionAPI) {
  pi.on('tool_call', async (event, ctx) => {
    if (event.toolName !== 'edit' && event.toolName !== 'write') return;
    if (typeof event.input.path !== 'string') return;
    try {
      const path = toolPath(ctx.cwd, event.input.path);
      if (!isHumanOnly(path)) {
        const entry = await lstat(path).catch((error: NodeJS.ErrnoException) => {
          if (error.code !== 'ENOENT') throw error;
        });
        if (!entry?.isSymbolicLink() || !isHumanOnly(await realpath(path))) return;
      }
      return {block: true, reason: `${path} is human-edited. Propose the change in chat and ask a human to apply it.`};
    } catch (error) {
      return {block: true, reason: `Cannot verify the human-only file guard for ${event.input.path}: ${error}`};
    }
  });
}
