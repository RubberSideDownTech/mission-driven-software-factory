import { execFile } from 'node:child_process';
import { lstat, readFile, realpath } from 'node:fs/promises';
import { dirname, join, resolve as absolute } from 'node:path';

export type Page = { path: string; text: string };
export type Source = 'current' | 'main';
export type Snapshot = { sources: Source[] } & (
  | { commit: string; pages: Page[] }
  | { commit?: string; pages?: never }
);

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

async function pagesAt(git: Git, commit: string): Promise<Page[]> {
  const files = await git(['ls-tree', '-z', commit, '--', 'notebook/index.md', 'notebook/entries/', 'notebook/experiments/']);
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
  if (!paths.has('notebook/index.md') || paths.size > 1000 || ['entries', 'experiments'].some(
    dir => !Array.from(paths.keys()).some(path => path.startsWith(`notebook/${dir}/`)))) {
    throw Error('Incomplete notebook');
  }
  const data = await git(['cat-file', '--batch'], Array.from(paths.values()).join('\n') + '\n');
  let offset = 0;
  const pages: Page[] = [];
  for (const [path, id] of paths) {
    const end = data.indexOf(10, offset);
    const [object, type, length] = data.toString('ascii', offset, end).split(' ');
    const start = end + 1;
    offset = start + Number(length) + 1;
    if (end < 0 || object !== id || type !== 'blob' || data[offset - 1] !== 10) throw Error('Unreadable blob');
    const text = decoder.decode(data.subarray(start, offset - 1));
    if (text.includes('\0')) throw Error('Binary page');
    pages.push({ path, text });
  }
  return pages;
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

export async function snapshots(root: string, factory: string, signal?: AbortSignal): Promise<Snapshot[]> {
  const checkout = await worktree(root, factory).catch(() => undefined);
  if (!checkout) return [{ sources: ['current'] }, { sources: ['main'] }];
  const git = repository(checkout.root, checkout.admin, signal);
  const groups: Snapshot[] = [];
  for (const source of ['current', 'main'] as const) {
    const commit = await resolve(git, source === 'current' ? 'HEAD' : 'refs/heads/main').catch(() => undefined);
    const shared = commit && groups.find(group => group.commit === commit);
    if (shared) shared.sources.push(source);
    else groups.push({ sources: [source], commit });
  }
  return Promise.all(groups.map(async (group): Promise<Snapshot> => {
    if (!group.commit) return group;
    try {
      return { sources: group.sources, commit: group.commit, pages: await pagesAt(git, group.commit) };
    } catch {
      signal?.throwIfAborted();
      return group;
    }
  }));
}
