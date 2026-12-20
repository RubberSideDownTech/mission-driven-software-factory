const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { copyFileSync, readFileSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const syntheticSubmission = require('./synthetic-submission.cjs');
const pin = require('./submission-pin.json');

module.exports = function stageArchiveLine(line) {
  const submission = syntheticSubmission();
  assert.equal(createHash('sha256').update(submission).digest('hex'), pin.sha256);
  const body = readFileSync(join(__dirname, '../cli/acceptance/fixtures/ac-3-archive-line.cjs'), 'utf8');
  copyFileSync(join(__dirname, 'submission-pin.json'), join(line, 'submission-pin.json'));
  writeFileSync(join(line, 'submission.tar'), submission);
  writeFileSync(join(line, 'launch'), `#!${process.execPath}\n${body}`, { mode: 0o700 });
  return submission;
};
