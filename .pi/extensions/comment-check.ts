import { createEditToolDefinition, createWriteToolDefinition, type ExtensionAPI } from '@earendil-works/pi-coding-agent';
import { execFileSync } from 'node:child_process';
import { constants } from 'node:fs';
import { access, lstat, mkdir, readFile, realpath, writeFile } from 'node:fs/promises';
import { basename, dirname, join, relative, sep } from 'node:path';
import { snapshot } from '../../software/artifact-review/review.mjs';
import { assertCommentFree, mayBeCode } from '../../software/comment-check/comments.mjs';

function inNotebookRuns(rootRelativePath: string) {
  return rootRelativePath.startsWith(`notebook${sep}runs${sep}`);
}

async function physicalWritePath(path: string) {
  const existing = await lstat(path).catch(error => {
    if (error.code !== 'ENOENT') throw error;
  });
  return existing ? realpath(path) : join(await realpath(dirname(path)), basename(path));
}

export default function (pi: ExtensionAPI) {
  let baseline: {root: string; files: Map<string, string>} | undefined;
  async function writeAgentFile(path: string, source: string) {
    const target = await physicalWritePath(path);
    if (!baseline || !inNotebookRuns(relative(baseline.root, target))) {
      await assertCommentFree(target, source);
      if (target !== path) await assertCommentFree(path, source);
    }
    await writeFile(path, source);
  }

  pi.registerTool(createEditToolDefinition(process.cwd(), {operations: {
    readFile, writeFile: writeAgentFile, access: path => access(path, constants.R_OK | constants.W_OK),
  }}));
  pi.registerTool(createWriteToolDefinition(process.cwd(), {operations: {
    writeFile: writeAgentFile, mkdir: async path => { await mkdir(path, {recursive: true}); },
  }}));

  let requestedRepair = false;
  pi.on('before_agent_start', async (_event, ctx) => {
    if (baseline) return;
    const git = execFileSync('git', ['rev-parse', '--show-toplevel'], {cwd: ctx.cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe']});
    const root = await realpath(git.trimEnd());
    baseline = {root, files: snapshot(root)};
  });
  pi.on('agent_before_settle', async event => {
    if (!baseline) return;
    const findings: string[] = [];
    for (const [path, version] of snapshot(baseline.root)) {
      if (baseline.files.get(path) === version || inNotebookRuns(path) || !mayBeCode(path)) continue;
      try {
        await assertCommentFree(path, await readFile(join(baseline.root, path), 'utf8'));
      } catch (error) { findings.push(String(error)); }
    }
    if (!findings.length) return;
    const repair = !requestedRepair;
    requestedRepair = true;
    return {
      ...(repair ? {continue: true} : {}),
      entries: [...event.entries, {type: 'custom_message' as const, customType: 'comment-check', display: true,
        content: ['Code comment check failed:', ...findings].join('\n')}],
    };
  });
  pi.on('agent_settled', () => { baseline = undefined; requestedRepair = false; });
}
