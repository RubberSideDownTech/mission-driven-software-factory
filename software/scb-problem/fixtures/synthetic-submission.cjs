const { execFileSync } = require('node:child_process');
const { mkdtempSync, rmSync, writeFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');

module.exports = function syntheticSubmission() {
  const root = mkdtempSync(join(tmpdir(), 'synthetic-submission-'));
  try {
    const entry = 'did_he_say_jump.py';
    writeFileSync(join(root, entry), 'print("{}")\n');
    writeFileSync(join(root, 'requirements.txt'), '');
    return execFileSync('tar', [
      '--format=ustar', '--mtime=@0', '--owner=0', '--group=0', '--numeric-owner', '--mode=0644',
      '-cf', '-', '-C', root, entry, 'requirements.txt',
    ], { env: { PATH: process.env.PATH, LC_ALL: 'C' } });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
};
