const { createHash } = require('node:crypto');
const { mkdirSync, mkdtempSync, rmSync, writeFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const syntheticSubmission = require('../../scb-problem/fixtures/synthetic-submission.cjs');

const root = mkdtempSync(join(tmpdir(), 'analysis-fixture-'));
process.once('exit', () => rmSync(root, { recursive: true, force: true }));
const bytes = syntheticSubmission();
const checksum = createHash('sha256').update(bytes).digest('hex');
const problem = 'eve_jump_planner';
const results = [
  { Core: [1, 2], Functionality: [0, 9], Regression: [0, 0] },
  { Core: [1, 1], Functionality: [4, 7], Regression: [1, 11] },
  { Core: [1, 1], Functionality: [3, 11], Regression: [6, 19] },
].map((categories, position) => {
  const checkpoint = `checkpoint_${position + 1}`;
  const folder = `${checkpoint}/grader`;
  const verdict = `${folder}/selected/evaluation.json`;
  const submission = `${folder}/submission.tar`;
  const digest = `${folder}/submission.sha256`;
  mkdirSync(join(root, folder, 'selected'), { recursive: true });
  writeFileSync(join(root, submission), bytes);
  writeFileSync(join(root, digest), `${checksum}  submission.tar\n`);
  const data = {
    schema_version: 1, problem_name: problem, checkpoint_name: checkpoint,
    tests: {}, pass_counts: {}, total_counts: {}, pytest_collected: 0,
    infrastructure_failure: false, pytest_exit_code: 1,
  };
  for (const [category, [passed, total]] of Object.entries(categories)) {
    data.pass_counts[category] = passed;
    data.total_counts[category] = total;
    data.pytest_collected += total;
    const cases = Array.from({ length: total }, (_, i) => `example_${position}_${category}_${i}`);
    data.tests[`${checkpoint}-${category}`] = {
      passed: cases.slice(0, passed), failed: cases.slice(passed), skipped: [],
    };
  }
  writeFileSync(join(root, verdict), JSON.stringify(data));
  return { checkpoint, verdict, submission, digest, pytest_exit_code: 1,
    attemptIds: [], evaluation: 'valid', purpose: 'normal', implementation: 'completed' };
});
writeFileSync(join(root, 'problem-run.json'), JSON.stringify({
  version: 1, runId: 'synthetic-trial', revision: 'synthetic', problem, status: 'complete', results,
  checkpoints: results.map(row => row.checkpoint),
}));
module.exports = root;
