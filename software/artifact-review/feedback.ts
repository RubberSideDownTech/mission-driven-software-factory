import { validAssessment } from './review-result.ts';
import type { Declaration } from './jev-judge.ts';

export const feedbackVersion = 'decision-edits-v1';
export type Edit = {operation: 'add' | 'remove' | 'replace'; target: string};
export type Finding = {requirement: string; evidence: string; change: string; edit?: Edit | null};
export type Judgment =
  | {verdict: 'PASSED'}
  | {verdict: 'FAILED'; findings: Finding[]}
  | {incomplete: string};

export function validReview(value: unknown): value is Judgment {
  if (validAssessment(value,'evidence')) return true;
  if (!value || typeof value!=='object' || !('findings' in value) || !Array.isArray(value.findings)) return false;
  const findings = value.findings.map(f => {
    if (!f || typeof f!=='object') return f;
    const {edit: ignored,...finding} = f;
    return finding;
  });
  return validAssessment({...value,findings},'evidence');
}

export function repairBlocker(review: Extract<Judgment,{verdict:'FAILED'}>, rules: Declaration[], artifact: string) {
  const lines = artifact.split(/\r?\n/);
  for (const {requirement,edit} of review.findings) {
    if (!rules.some(r=>requirement===r.id || requirement===r.id+' '+r.text))
      return 'Unknown requirement: '+requirement;
    if (!edit || typeof edit!=='object' || Object.keys(edit).sort().join(',')!=='operation,target' ||
        !['add','remove','replace'].includes(edit.operation) || typeof edit.target!=='string' || !edit.target.trim())
      return 'Missing or invalid structured edit instruction for '+requirement;
    if (lines.filter(line=>line===edit.target).length!==1)
      return 'Edit target must identify one current line for '+requirement;
  }
}
