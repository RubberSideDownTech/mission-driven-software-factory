import { execFileSync } from 'node:child_process';
import { reviewPath, specFor } from './review-path.mjs';
import { lstatSync, realpathSync } from 'node:fs';
import { resolve } from 'node:path';

export function snapshot(root) {
  const paths = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { cwd: root, encoding: 'utf8' });
  const files = new Map();
  for (const path of paths.split('\0').filter(Boolean)) {
    const full = resolve(root, path);
    try {
      const stat = lstatSync(full, { bigint: true });
      if (stat.isFile() && realpathSync(full) === full) files.set(path, `${stat.ino}:${stat.size}:${stat.mtimeNs}:${stat.ctimeNs}`);
    } catch (e) { if (!['ENOENT', 'ENOTDIR'].includes(e.code)) throw e; }
  }
  return files;
}

export function isArtifactReviewPath(path) {
  return path.endsWith('.md') && !path.startsWith('software/');
}

function changedSpec(path, initial, now) {
  const old = specFor(path, initial), current = specFor(path, now);
  if (old !== current) return [old, current].filter(Boolean).join(' → ');
  if (current && initial.get(current) !== now.get(current)) return current;
}

export function conflictingEdit(path, initial, now) {
  if (!path.endsWith('_spec.md')) return changedSpec(path, initial, now);
  const projected = new Set(now.keys()).add(path);
  for (const artifact of new Set([...initial.keys(), ...now.keys()])) {
    if (initial.get(artifact) === now.get(artifact)) continue;
    if ([specFor(artifact, initial), specFor(artifact, projected)].includes(path)) return artifact;
  }
}

export async function review(root, before, after, judge) {
  const findings = [];
  for (const path of new Set([...before.keys(), ...after.keys()])) {
    if (!isArtifactReviewPath(path) || before.get(path) === after.get(path)) continue;
    if (!after.has(path)) continue;
    const conflict = changedSpec(path, before, after);
    const record = conflict
      ? {path, spec: specFor(path, after) ?? specFor(path, before), result: {incomplete: `Artifact and spec (${conflict}) changed in the same turn. Settle the spec in a separate task.`}}
      : await reviewPath(root, path, after, judge);
    if (record) findings.push(record);
  }
  return findings;
}
