import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

export const amendment = 'notebook/experiments/pairing.md';
export const intake = 'notebook/entries/2026-12-18-intake.md';
export const history = 'notebook/entries/2026-12-20-platform.md';
export const scheduling = 'Scheduling amendment: After commissioning, try two independent problems together. Keep checkpoints sequential within each problem. Only increase to at most four if both trials reconcile, capacity permits and there is no sign of contention affecting timing or grades.';

export function repository() {
  const root = mkdtempSync(join(tmpdir(), 'notebook-'));
  const git = (...args: string[]) => execFileSync('git', args, {
    cwd: root, encoding: 'utf8', env: {
      PATH: '/usr/local/bin:/usr/bin', GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null',
      GIT_AUTHOR_DATE: '2026-12-21T10:00:00Z', GIT_COMMITTER_DATE: '2026-12-21T10:00:00Z',
    },
  }).trim();
  const put = (path: string, content: string) => {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), content + '\n');
  };
  const commit = () => {
    git('add', '.');
    git('-c', 'user.email=fixture@example.invalid', '-c', 'user.name=Fixture', 'commit', '-qm', 'Record notes');
    return git('rev-parse', 'HEAD');
  };
  git('init', '-qb', 'main');
  put('notebook/index.md', '# Lab index\nThe next investigation concerns rejected referrals.');
  put(history, '# Platform choice\nFor Roam experiments we chose Daytona v2. Existing Fabro runs stay on v0.');
  put(intake, '# Trial intake\nThe December intake cutoff for the trial is 17:00 UTC.');
  put('notebook/experiments/dispatch.md', '# Dispatch\n2026-12-17\n\nThe dispatch trial measures idle cost per minute.');
  const main = commit();
  function branch() {
    git('checkout', '-qb', 'trial');
    put(intake, '# Trial intake\nThe December intake cutoff for the trial is 16:00 UTC.');
    put(amendment, `# Trial plan${'\n'.repeat(12)}${scheduling}`);
    return commit();
  }
  return { root, main, branch, git, put, commit, close: () => rmSync(root, { recursive: true, force: true }) };
}
