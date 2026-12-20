import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const privatePath = /^(?:notebook\/runs\/(?!README\.md$)|(?:notebook|stories)\/evidence\/)|(?:^|\/)(?:\.env(?:\..*)?|\.local-preview|node_modules|submission|telemetry|\.factory-traces|traces|sessions|checkpoint_\d+(?:\.md)?|checkpoint-requirements\.md|(?:evaluation|attempt|measurement|verdict|report|problem-run|(?:.*-)?results)\.json)(?:\/|$)|\.(?:jsonl|pack|tar|gz|zip|log|pem|key)$/i;
const marker = /slop-code-bench[-]canary|benchmark data should never appear in training\s+corpora|violet\s+asteroid\s+teaspoon|\btest_\w+\[[^\]\r\n]+\]/i;
const snapshot = mkdtempSync(join(tmpdir(), 'publication-'));
try {
  const index = execFileSync('git', ['ls-files', '--stage', '-z'], { encoding: 'utf8' });
  let count = 0;
  for (const entry of index.split('\0').filter(Boolean)) {
    const [mode, hash, stage] = entry.slice(0, entry.indexOf('\t')).split(' ');
    const path = entry.slice(entry.indexOf('\t') + 1);
    if (!['100644', '100755'].includes(mode) || stage !== '0' || (path !== '.env.example' && privatePath.test(path))) {
      throw Error(`Review excluded path or unsupported index entry: ${JSON.stringify(path)}`);
    }
    const bytes = execFileSync('git', ['cat-file', 'blob', hash], { maxBuffer: 16 * 1024 * 1024 });
    const content = new TextDecoder('utf8', { fatal: true }).decode(bytes);
    if (bytes.includes(0) || marker.test(content) || (path === '.env.example' && /^[ \t]*[^#\s][^=\n]*=.+$/m.test(content))) {
      throw Error(`Review possible private material in ${JSON.stringify(path)}`);
    }
    writeFileSync(join(snapshot, `${++count}.txt`), bytes);
  }
  const empty = join(snapshot, '.gitleaksignore');
  writeFileSync(empty, '');
  execFileSync('gitleaks', ['dir', '--redact', '--no-banner', '--ignore-gitleaks-allow', '--gitleaks-ignore-path', empty, '.'], {
    cwd: snapshot, stdio: 'inherit', env: { PATH: process.env.PATH },
  });
  console.log(`Checked ${count} indexed files. Review content and commit metadata separately before publishing.`);
} finally {
  rmSync(snapshot, { recursive: true, force: true });
}
