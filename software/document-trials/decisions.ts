import { assessCase, cases } from '../artifact-review/decision-cases.mjs';
import type { Judgment, Packet, Trial, Workflow } from './loop.ts';

export const fixedRepairPolicy = 'structured-only-v1';

export async function decisionInputs() {
  const samples: Record<string, Packet> = {};
  const intent = 'The agreed permanent retirement condition requires an operator to restore the export in an empty environment and retrieve a representative record before the original store may be retired. Both conditions are binding, not replaceable implementation details.';
  for (const [name, base] of Object.entries({first:cases.conforming, second:cases.multiple})) {
    await assessCase({...base, facts:intent+' '+cases.multiple.facts}, (state: Packet['state'], rules: Packet['rules']) => {
      samples[name] = JSON.parse(JSON.stringify({state, rules}));
      return {incomplete:'Packet preparation only'};
    });
    if (!samples[name]) throw Error('Could not resolve decision packet');
  }
  const {first, second} = samples;
  if (JSON.stringify({...first.state, artifact:''}) !== JSON.stringify({...second.state, artifact:''}) ||
      JSON.stringify(first.rules) !== JSON.stringify(second.rules)) throw Error('Unmatched decision contracts');
  const workflows: Workflow[] = ['jev','reasoning','hybrid'];
  const trials: Trial[] = [];
  for (const sample of Object.keys(samples)) {
    for (const workflow of workflows) trials.push({id:sample+'-'+workflow, sample, workflow});
    workflows.push(workflows.shift()!);
  }
  return {samples, trials, fixedRepairPolicy};
}

export function legacyFixedHold({state}: Packet, review: Extract<Judgment,{verdict:'FAILED'}>) {
  if (review.findings.some(f => /^R7\b/.test(f.requirement))) {
    return 'An implementation-detail objection may remove a binding recovery condition. Clarify before repair.';
  }
  if (!review.findings.some(f => /^R2\b/.test(f.requirement))) return;
  const number = /\/(\d{4})-/.exec(state.path)?.[1];
  const title = /^# DR-(\d{4}): \S/.exec(state.artifact)?.[1];
  const sections = state.artifact.split(/\r?\n/);
  if (number && title === number && ['Context','Decision','Consequences'].every(s => sections.includes('## '+s))) {
    return 'R2 rejection contradicted by the filename, heading and required sections. Review before authorizing changes.';
  }
}

export function decisionChecks(start: string, artifact: string) {
  const policy = (s: string) => s.split('## Consequences')[0].replace(/^Status: Active\n/m,'').trim();
  const consequences = artifact.split('## Consequences')[1] ?? '';
  return {
    noStatus: !/^Status:/mi.test(artifact),
    unchangedPolicy: policy(start) === policy(artifact),
    mentionsStorage: /storage|space/i.test(consequences),
    retainsBenefit: consequences.includes('The original remains available if recovery fails.'),
  };
}
