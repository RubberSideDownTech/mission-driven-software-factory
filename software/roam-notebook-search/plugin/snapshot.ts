import { execFile } from 'node:child_process';
import { lstat, readFile, realpath } from 'node:fs/promises';
import { dirname, join, resolve as absolute } from 'node:path';

export type Page = { path: string; text: string };
export type Source = 'current' | 'main';
const indexPath = 'notebook/index.md';
type Pages = readonly [...Page[], { path: typeof indexPath; text: string }];
export type Readable = { commit: string; pages: Pages };
type Resolved = Readable | { commit: string; pages?: never };
type Snapshot = Resolved | { commit?: never; pages?: never };
export type Comparison =
  | readonly [Resolved & { sources: readonly ['current', 'main'] }]
  | readonly [Snapshot & { sources: readonly ['current'] }, Snapshot & { sources: readonly ['main'] }];

const maxBytes = 8 * 1024 * 1024;
const hash = /^[0-9a-f]{40}(?:[0-9a-f]{24})?$/;
const decoder = new TextDecoder('utf-8', { fatal: true });

type Git = (args: string[], input?: string) => Promise<Buffer>;

function repository(root: string, admin: string, signal?: AbortSignal): Git {
  return (args, input) => new Promise((resolve, reject) => {
    const child = execFile('/usr/local/bin/git', ['--no-replace-objects', '--no-lazy-fetch',
      `--git-dir=${admin}`, ...args], {
      cwd: root, signal, timeout: 5000, maxBuffer: maxBytes, encoding: 'buffer',
      env: { GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null', GIT_OPTIONAL_LOCKS: '0',
        GIT_ALLOW_PROTOCOL: '', GIT_TERMINAL_PROMPT: '0', LC_ALL: 'C' },
    }, (error, output) => error ? reject(error) : resolve(output));
    child.stdin?.on('error', reject).end(input);
  });
}

async function resolve(git: Git, ref: 'HEAD' | 'refs/heads/main') {
  const commit = (await git(['show-ref', '--verify', '--hash', ref])).toString().trim();
  if (!hash.test(commit)) throw Error('Missing revision');
  return commit;
}

async function pagesAt(git: Git, commit: string): Promise<Pages> {
  const files = await git(['ls-tree', '-z', commit, '--', indexPath, 'notebook/entries/', 'notebook/experiments/']);
  const paths = new Map<string, string>();
  for (const row of decoder.decode(files).split('\0').filter(Boolean)) {
    const [info, path] = row.split('\t');
    const [mode, kind, id] = info.split(' ');
    if (!path || /[\x00-\x1f\x7f]/.test(row.slice(info.length + 1))) throw Error('Invalid tree');
    if (!path.endsWith('.md') || /(?:\/README|_spec)\.md$/.test(path)) continue;
    if (!/^notebook\/(?:index|(?:entries|experiments)\/[^/.][^/]*)\.md$/.test(path)
      || !/^100(?:644|755)$/.test(mode) || kind !== 'blob' || !hash.test(id) || paths.has(path)) {
      throw Error('Not a regular notebook page');
    }
    paths.set(path, id);
  }
  const index = paths.get(indexPath);
  if (!index || paths.size > 1000 || ['entries', 'experiments'].some(
    dir => !Array.from(paths.keys()).some(path => path.startsWith(`notebook/${dir}/`)))) {
    throw Error('Incomplete notebook');
  }
  paths.delete(indexPath);
  const data = await git(['cat-file', '--batch'], [...paths.values(), index].join('\n') + '\n');
  let offset = 0;
  function textOf(id: string) {
    const end = data.indexOf(10, offset);
    const [object, type, length] = data.toString('ascii', offset, end).split(' ');
    const start = end + 1;
    offset = start + Number(length) + 1;
    if (end < 0 || object !== id || type !== 'blob' || data[offset - 1] !== 10) throw Error('Unreadable blob');
    const text = decoder.decode(data.subarray(start, offset - 1));
    if (text.includes('\0')) throw Error('Binary page');
    return text;
  }
  const notes = Array.from(paths, ([path, id]) => ({ path, text: textOf(id) }));
  return [...notes, { path: indexPath, text: textOf(index) }];
}

async function worktree(folder: string, factory: string) {
  if (!factory.startsWith('/') || await realpath(folder) !== folder) return;
  let root = folder;
  while (true) {
    const marker = join(root, '.git');
    const stat = await lstat(marker).catch(error => {
      if (error.code !== 'ENOENT') throw error;
    });
    if (!stat) {
      if (dirname(root) === root) return;
      root = dirname(root);
      continue;
    }
    if (stat.isDirectory()) return root === factory ? { root, admin: marker } : undefined;
    if (!stat.isFile() || stat.size > 8192) return;
    const target = (await readFile(marker, 'utf8')).trim().match(/^gitdir: (.+)$/)?.[1];
    if (!target) return;
    const admin = absolute(root, target);
    if (dirname(admin) !== join(factory, '.git/worktrees')) return;
    if (await realpath(admin) !== admin) return;
    for (const [file, expected] of [['gitdir', marker], ['commondir', dirname(dirname(admin))]]) {
      const link = join(admin, file);
      if (!(await lstat(link)).isFile() || absolute(admin, (await readFile(link, 'utf8')).trim()) !== expected) return;
    }
    return { root, admin };
  }
}

async function read(git: Git, commit: string, signal?: AbortSignal): Promise<Resolved> {
  try {
    return { commit, pages: await pagesAt(git, commit) };
  } catch {
    signal?.throwIfAborted();
    return { commit };
  }
}

export async function snapshots(root: string, factory: string, signal?: AbortSignal): Promise<Comparison> {
  const checkout = await worktree(root, factory).catch(() => undefined);
  if (!checkout) return separate({ current: {}, main: {} });
  const git = repository(checkout.root, checkout.admin, signal);
  const head = await resolve(git, 'HEAD').catch(() => undefined);
  const primary = await resolve(git, 'refs/heads/main').catch(() => undefined);
  if (head && head === primary) return [{ ...await read(git, head, signal), sources: ['current', 'main'] as const }];
  const [current, main] = await Promise.all([
    head ? read(git, head, signal) : {},
    primary ? read(git, primary, signal) : {},
  ]);
  return separate({ current, main });
}

export function separate({ current, main }: { current: Snapshot; main: Snapshot }): Comparison {
  return [{ ...current, sources: ['current'] }, { ...main, sources: ['main'] }];
}
