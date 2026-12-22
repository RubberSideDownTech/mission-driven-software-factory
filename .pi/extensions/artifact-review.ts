import type { ExtensionAPI } from '@earendil-works/pi-coding-agent';
import { execFileSync } from 'node:child_process';
import { realpathSync } from 'node:fs';
import { relative, resolve, sep } from 'node:path';
import { reviewFamilies, reviewPath } from '../../software/artifact-review/review-path.mjs';
import { conflictingEdit, isArtifactReviewPath, review, snapshot } from '../../software/artifact-review/review.mjs';
import { makeJevJudge } from '../../software/artifact-review/jev-judge.ts';
import { makeReasoningJudge } from '../../software/artifact-review/reasoning-judge.ts';

function repositoryRoot(cwd: string) {
  return realpathSync(execFileSync('git', ['rev-parse', '--show-toplevel'], {cwd, encoding: 'utf8'}).trimEnd());
}

export default function register(pi: ExtensionAPI) {
  let start: {root: string; artifacts: Map<string, string>} | Error | undefined;

  function recordArtifact(record: Awaited<ReturnType<typeof review>>[number], requested = false) {
    pi.appendEntry('artifact-review', record);
    const {path, spec, result} = record;
    const scope = `${path} — ${spec}`;
    if (result.incomplete) return [`${scope}: Incomplete: ${result.incomplete}`];
    if (result.verdict === 'PASSED') return requested ? [`${scope}: PASSED`] : [`✓ ${path}`];
    return [`${scope}: FAILED`, ...result.findings.map((f: {requirement: string; evidence: string; change: string}) => `Requirement: ${f.requirement}\nEvidence: ${f.evidence}\nChange: ${f.change}`)];
  }
  for (const family of reviewFamilies) pi.registerCommand(`review-${family.name}`, {
    description: `Review ${family.name} against its artifact spec (advisory)`,
    handler: async (args, ctx) => {
      const selection = args.trim();
      const target = selection.match(/^(jev|reasoning) (decisions\/\d{4}-[^/]+\.md)$/);
      if (selection && (family.name !== 'decisions' || !target || !family.matches(target[2]))) {
        const usage = family.name === 'decisions' ? ' [jev|reasoning decisions/NNNN-name.md]' : '';
        ctx.ui.notify(`Usage: /review-${family.name}${usage}`, 'warning');
        return;
      }
      const lines: string[] = [];
      const records = [];
      try {
        const root = repositoryRoot(ctx.cwd);
        const files = snapshot(root);
        const judge = target?.[1] === 'reasoning' ? makeReasoningJudge(ctx.modelRegistry) : makeJevJudge(ctx.modelRegistry);
        if (target && !files.has(target[2])) throw Error('Selected decision unavailable');
        const paths = target ? [target[2]] : [...files.keys()].filter(family.matches).sort();
        for (const path of paths) {
          const record = await reviewPath(root, path, files, judge);
          if (record) { records.push(record); lines.push(...recordArtifact(record, true)); }
        }
      } catch (error) { lines.push(`Not reviewed: ${String(error)}`); }
      pi.sendMessage({customType: 'review', display: true,
        details: {records}, content: `Artifact review: ${family.name} (advisory)\n\n` + (lines.join('\n') || 'No matching artifacts found.')}, {triggerTurn: false});
    },
  });
  pi.on('tool_call', (event, ctx) => {
    if (!start || start instanceof Error || (event.toolName !== 'edit' && event.toolName !== 'write') || typeof event.input.path !== 'string') return;
    const path = relative(start.root, resolve(ctx.cwd, event.input.path)).split(sep).join('/');
    if (!isArtifactReviewPath(path)) return;
    const conflict = conflictingEdit(path, start.artifacts, snapshot(start.root));
    if (conflict) return {block: true, reason: `Cannot edit ${path}: ${conflict} changed in this turn. Make spec and artifact changes in separate tasks.`};
  });
  pi.on('before_agent_start', (_event, ctx) => {
    if (start) return;
    try {
      const root = repositoryRoot(ctx.cwd);
      start = {root, artifacts: snapshot(root)};
    } catch (error) {
      start = error instanceof Error ? error : Error(String(error));
    }
  });
  pi.on('agent_settled', async (event, ctx) => {
    const baseline = start;
    start = undefined;
    if (event.aborted || !baseline) return;
    let summary: string;
    try {
      if (baseline instanceof Error) throw baseline;
      const {root, artifacts} = baseline;
      const findings = await review(root, artifacts, snapshot(root), makeJevJudge(ctx.modelRegistry));
      if (!findings.length) return;
      const lines = findings.flatMap(record => recordArtifact(record));
      const passed = findings.filter(record => record.result.verdict === 'PASSED').length;
      const failed = findings.filter(record => record.result.verdict === 'FAILED').length;
      const incomplete = findings.length - passed - failed;
      lines.push('', `${passed} passed · ${failed} failed · ${incomplete} incomplete`);
      summary = lines.join('\n');
    } catch (error) {
      summary = `Not reviewed: ${String(error)}`;
    }
    pi.sendMessage({customType: 'review', display: true,
      content: 'Review (advisory)\n\nArtifact review:\n' + summary}, {triggerTurn: false});
  });
}
