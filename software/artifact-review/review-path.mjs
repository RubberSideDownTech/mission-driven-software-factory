import { lstatSync, readFileSync, realpathSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';

import { validAssessment } from './review-result.ts';
import { openingFence, closesFence } from './markdown-fence.mjs';

const decisionSpecPath = 'decisions/decision_spec.md';

export function isDecisionRecord(path) {
  return /^decisions\/\d{4}-[^/]+\.md$/.test(path) && !path.endsWith('_spec.md');
}

function singleDocument(base, parse) {
  return {name: base.split('/')[1], spec: base + '_spec.md', matches: path => path === base + '.md', parse};
}

function notebookFamily(name, directory, specName) {
  const prefix = `notebook/${directory}/`;
  function matches(path) {
    if (!path.startsWith(prefix)) return false;
    const file = path.slice(prefix.length);
    return !file.includes('/') && file.endsWith('.md') && file !== 'README.md' && !file.endsWith('_spec.md');
  }
  return {name, spec: prefix + specName, matches, parse: reviewContract};
}

export const reviewFamilies = [
  notebookFamily('notebook', 'entries', 'entry_spec.md'),
  notebookFamily('experiments', 'experiments', 'experiment_spec.md'),
  {name: 'decisions', spec: decisionSpecPath, matches: isDecisionRecord, parse: decisionContract},
  {name: 'stories', spec: 'stories/story_spec.md', parse: reviewContract, matches: path =>
    /^stories\/[^/]+\.md$/.test(path) && path !== 'stories/README.md' && !path.endsWith('_spec.md')},
  singleDocument('domain/glossary', reviewContract),
  singleDocument('domain/references', reviewContract),
  singleDocument('domain/charter', legacyReview),
];

function reviewSource(path, files) {
  if (!path.endsWith('.md') || path.endsWith('_spec.md')) return;
  const family = reviewFamilies.find(f => f.matches(path));
  if (!path.startsWith('notebook/')) {
    const sibling = path.slice(0, -3) + '_spec.md';
    if (files.has(sibling)) return reviewFamilies.find(f => f.spec === sibling) ?? {spec: sibling, parse: legacyReview};
  }
  if (family && files.has(family.spec)) return family;
}

export function specFor(path, files) {
  return reviewSource(path, files)?.spec;
}

function document(root, path) {
  const full = resolve(root, path);
  if (realpathSync(full) !== full || !lstatSync(full).isFile() || lstatSync(full).size > 64 * 1024) throw Error('not a regular document under 64 KiB');
  return readFileSync(full, 'utf8');
}

function isReviewInput(line) {
  return line.startsWith('- Review input:');
}

export function reviewQuestions(spec) {
  const legacyProse = {}, questions = {};
  let hasChecklist = false, inChecklist = false, fence = '';
  for (const [i, line] of spec.split(/\r?\n/).entries()) {
    const id = `L${i + 1}`;
    if (line.trim() && !isReviewInput(line)) legacyProse[id] = line;
    if (fence) {
      if (closesFence(line, fence)) fence = '';
      continue;
    }
    fence = openingFence(line) ?? '';
    if (fence) continue;
    if (/^#{1,2}\s/.test(line)) {
      inChecklist = /^##\s+(?:\d+\.\s+)?Validation Checklist\s*$/i.test(line);
      hasChecklist ||= inChecklist;
    } else if (inChecklist && /^ {0,3}[-*+][ \t]+\[ \][ \t]+\S/.test(line)) questions[id] = line;
  }
  const selectable = hasChecklist ? questions : legacyProse;
  if (!Object.keys(selectable).length) throw Error(`${hasChecklist ? 'Validation Checklist' : 'Spec'} contains no review questions`);
  return selectable;
}

function inputPath(line, location) {
  const path = /^- Review input: `(domain\/[\w-]+\.md)`\s*$/.exec(line)?.[1];
  if (!path) throw Error(`${location}: invalid review input declaration: ${line}`);
  return path;
}

function legacyReview(requirements, spec) {
  return {
    declarations: Object.entries(reviewQuestions(requirements)).map(([id, text]) => ({id, kind: 'question', text})),
    inputs: requirements.split(/\r?\n/).filter(isReviewInput).map(line => inputPath(line, spec)),
  };
}

function numberedContract(lines) {
  const inputs = [], declarations = [], structural = [];
  for (const line of lines) {
    if (!line.trim()) continue;
    const input = /^- input: (peers|domain\/[\w-]+\.md)$/.exec(line);
    const rule = /^- \[(R[1-9]\d*)\] (\S.*)$/.exec(line);
    const check = /^- check: nonempty (R[1-9]\d*)$/.exec(line);
    if (input) inputs.push(input[1]);
    else if (check) structural.push(check[1]);
    else if (rule) {
      const [, id, text] = rule;
      if (declarations.some(d => d.id === id)) throw Error(`duplicate requirement: ${id}`);
      declarations.push({id, text, kind: 'rule'});
    } else throw Error('expected a numbered requirement or input under ## Requirements');
  }
  if (!declarations.length) throw Error('no numbered requirements');
  const checks = structural.map(id => {
    const rule = declarations.find(d => d.id === id);
    if (!rule) throw Error(`unknown check requirement: ${id}`);
    return {requirement: `${id} ${rule.text}`, evaluate: (_, artifact) => {
      if (!artifact.trim()) return {evidence: 'Empty artifact: all required content is missing.', change: rule.text};
    }};
  });
  return {inputs, declarations, checks};
}

export function decisionContract(spec) {
  const lines = spec.split(/\r?\n/);
  let fence = '', heading = -1, legacy = false;
  for (const [i, line] of lines.entries()) {
    if (fence) {
      if (closesFence(line, fence)) fence = '';
      continue;
    }
    if (line === '## Requirements') {
      if (heading !== -1) throw Error('duplicate numbered requirements section');
      heading = i;
    }
    if (line === '```review-contract') legacy = true;
    fence = openingFence(line) ?? '';
  }
  if (heading === -1) return reviewContract(spec);
  if (legacy) throw Error('Conflicting review contracts');
  return numberedContract(lines.slice(heading + 1));
}

function reviewContract(spec) {
  const lines = spec.split(/\r?\n/);
  const inputs = [], checks = [], declarations = [];
  let openingLine = 0, inside = false, exampleFence = '';
  for (const [i, line] of lines.entries()) {
    const id = `L${i + 1}`;
    if (inside) {
      if (line === '```') { inside = false; continue; }
      if (!line.trim()) continue;
      const input = /^input: (domain\/[\w-]+\.md)$/.exec(line);
      const declaration = /^(question|rule): (\S.*)$/.exec(line);
      const check = /^check: ([\w-]+) \| (\S.*)$/.exec(line);
      if (input) inputs.push(input[1]);
      else if (line === 'input: peers') inputs.push('peers');
      else if (declaration) declarations.push({id, kind: declaration[1], text: declaration[2]});
      else if (check) {
        const [, key, text] = check;
        if (key !== 'story-uuid-match') throw Error(`${id}: unknown check: ${key}`);
        checks.push({evaluate: storyUuidMismatch, requirement: `${id} ${text}`});
      } else throw Error(`${id}: expected input: domain/name.md, question: text, rule: direction, or check: key | text`);
      continue;
    }
    if (exampleFence) {
      if (closesFence(line, exampleFence)) exampleFence = '';
    } else if (line === '```review-contract') {
      if (openingLine) throw Error(`${id}: duplicate review-contract (first at L${openingLine})`);
      openingLine = i + 1;
      inside = true;
    } else exampleFence = openingFence(line) ?? '';
  }
  if (!openingLine) throw Error('missing review-contract block');
  if (inside) throw Error(`L${openingLine}: unclosed review-contract block`);
  if (!checks.length && !declarations.length) throw Error(`L${openingLine}: review-contract requires at least one rule, question, or check`);
  return {inputs, checks, declarations};
}

function companionDocuments(root, paths, files) {
  const companions = {};
  for (const path of paths) {
    if (!files.has(path)) throw Error(`required review input unavailable: ${path}`);
    try { companions[path] = document(root, path); }
    catch (error) { throw Error(`required review input ${path}: ${error.message}`); }
  }
  return companions;
}

function storyUuidMismatch(path, artifact) {
  const title = artifact.split(/\r?\n/, 1)[0];
  const filenameId = /-([\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12})\.md$/i.exec(path)?.[1];
  const titleId = /^# .+ — (\S+)\s*$/.exec(title)?.[1];
  if (!filenameId || filenameId !== titleId) {
    return {evidence: `L1 ${title}`, change: 'Use the same valid UUIDv4 in the filename and story heading.'};
  }
}

export async function reviewPath(root, path, files, judge, context) {
  const source = reviewSource(path, files);
  if (!files.has(path)) return;
  const spec = source?.spec ?? reviewFamilies.find(f => f.matches(path))?.spec;
  if (!spec) return;
  const subject = {path, spec};
  const digest = text => createHash('sha256').update(text).digest('hex');
  try {
    const artifact = document(root, path);
    subject.artifactSha256 = digest(artifact);
    if (!source) throw Error(`Required spec unavailable: ${spec}`);
    const requirements = document(root, spec);
    subject.specSha256 = digest(requirements);
    const {inputs, checks = [], declarations} = source.parse(requirements, spec);
    const peers = inputs.includes('peers')
      ? [...files.keys()].filter(other => other !== path && source.matches(other)).sort()
      : undefined;
    const paths = inputs.flatMap(input => input === 'peers' ? peers : [input]);
    const companions = companionDocuments(root, paths, files);
    subject.companionSha256 = Object.fromEntries(Object.entries(companions).map(([name, text]) => [name, digest(text)]));
    for (const {evaluate, requirement} of checks) {
      const mismatch = evaluate(path, artifact);
      if (mismatch) return {...subject, result: {verdict: 'FAILED', findings: [{requirement, ...mismatch}]}};
    }
    if (!declarations.length) return {...subject, result: {verdict: 'PASSED'}};
    const state = {path, spec: requirements, artifact, companions};
    if (peers) {
      state.peers = peers;
      const peerApproval = Object.fromEntries(peers.map(p => [p, context?.peerApproval?.[p] ?? 'unknown']));
      state.context = {...context, peerApproval};
    } else if (context) state.context = context;
    if (state.context) subject.contextSha256 = digest(JSON.stringify(state.context));
    const assessment = await judge(state, declarations);
    let result;
    try { result = structuredClone(assessment); }
    catch { throw Error('Invalid reviewer result: expected plain review data'); }
    if (!validAssessment(result, 'evidence')) throw Error('Invalid reviewer result: expected a pass, a failure with actionable findings, or a reason review could not complete');
    return {...subject, result};
  } catch (e) { return {...subject, result: {incomplete: e.message}}; }
}
