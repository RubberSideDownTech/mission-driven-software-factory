import {mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {reviewPath} from './review-path.mjs';

const spec = 'decisions/decision_spec.md';
const path = 'decisions/0042-store-retirement.md';
const peer = 'decisions/0001-recovery.md';
const references = 'domain/references.md';

const record = `# DR-0042: Verify recovery before retiring a store

## Context

An export can be readable even when it cannot restore the records people need.

## Decision

Keep the original store until an operator restores its export in an empty environment and retrieves a representative record. This tests usable recovery before removing the fallback.

## Consequences

The original remains available if recovery fails. Running both environments during the check consumes extra storage.
`;

const facts = 'A readable export can fail to restore needed records. Keeping the original preserves a fallback. A test restore needs temporary storage for a second environment.';
const gainOnly = record.replace(' Running both environments during the check consumes extra storage.', '');
const duplicate = record.replace('DR-0042', 'DR-0001');
const layout = `# DR-0042: Move the procedure

## Context

The procedure for restoring an export is hard to find.

## Decision

Move the paragraph from the bottom of the current operator manual to page two so it is easier to find. No ongoing obligation or external dependency changes.

## Consequences

We expect operators to find the instructions sooner, but the editor must update the table of contents.
`;

export const cases = {
  conforming: {artifact: record, expected: []},
  single: {facts, artifact: gainOnly, expected: ['R5']},
  multiple: {facts, artifact: gainOnly.replace('\n', '\nStatus: Active\n'), expected: ['R3', 'R5']},
  empty: {artifact: '', expected: ['R2']},
  inline: {artifact: record.replace('\n', '\nStatus: Active; Decider: Office\n'), expected: ['R3','R3']},
  unaided: {artifact: gainOnly, expected: ['R5']},
  sameLine: {
    artifact: record.replace('an operator restores','a Restorer restores').replace('a representative record.', 'a representative record, a milestone we call **SafePoint**, a new shared term.'),
    glossary: '# Terms\n* **Restorer:** Operator responsible for recovery.', expected: ['R10','R10']},
  mixedTerms: {
    artifact: record.replace('an operator restores','a Restorer restores').replace('## Consequences','This introduces the new shared term **SafePoint** for the verified recovery milestone.\n\n## Consequences'),
    glossary: '# Terms\n* **Restorer:** Operator responsible for recovery.', expected: ['R10','R10']},
  wrongTitle: {artifact: record.replace('DR-0042', 'DR-0043'), expected: ['R2']},
  twoTerms: {artifact: record.replace('an operator restores', 'a Restorer restores').replace('retrieves a representative record', 'retrieves a representative Ledger'),
    glossary: '# Terms\n* **Restorer:** Operator responsible for recovery.\n* **Ledger:** A recoverable record.', expected: ['R10','R10']},
  unrelated: {artifact: record, prior: '# DR-0001: Require training before site visits\n\n## Context\nAccess must be safe.\n\n## Decision\nRequire training before a visit.\n\n## Consequences\nLower expected risk at the cost of training time.', expected: []},
  repeated: {artifact: record.replace('\n', '\nStatus: Active\nDecider: Office\n'), expected: ['R3', 'R3']},
  duplicate: {artifact: record, prior: duplicate, approved: true, expected: ['R12']},
  layout: {artifact: layout, expected: ['R7']},
  preference: {artifact: record, preference: 'A diagram would be nice but is optional.', expected: []},
  missing: {artifact: record, missing: true, expected: null},
  ambiguous: {artifact: record, prior: duplicate, expected: null},
  corrected: {artifact: gainOnly.trimEnd() + ' The operator must pay for temporary storage during the restore.\n', expected: []},
};

export async function assessCase(example, judge, submit) {
  const root = mkdtempSync(join(tmpdir(), 'decision-case-'));
  try {
    const files = new Set();
    for (const dir of ['decisions', 'domain']) mkdirSync(join(root, dir));
    function put(file, contents) {
      writeFileSync(join(root, file), contents);
      files.add(file);
    }
    put(spec, readFileSync(new URL('../../' + spec, import.meta.url)));
    put(path, example.artifact);
    put('domain/glossary.md', example.glossary ?? '# Terms\nNo specialized terms in this exercise.');
    if (!example.missing) put(references, '# Sources\nNo external models adopted.');
    if (example.prior) put(peer, example.prior);
    const context = example.approved ? {peerApproval: {[peer]: 'approved'}}
      : example.preference ? {preference: example.preference}
      : example.facts ? {facts: example.facts} : undefined;
    if (submit && !context) return await submit(root, path);
    return await reviewPath(root, path, files, judge, context);
  } finally {
    rmSync(root, {recursive: true, force: true});
  }
}
