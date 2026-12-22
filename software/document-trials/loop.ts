import { createHash } from 'node:crypto';
import { validReview, repairBlocker } from '../artifact-review/feedback.ts';
import type { Judgment } from '../artifact-review/feedback.ts';
export type { Judgment } from '../artifact-review/feedback.ts';
import type { Declaration, ReviewState } from '../artifact-review/jev-judge.ts';

export type Packet = {state: ReviewState; rules: Declaration[]};
export type Workflow = 'jev' | 'reasoning' | 'hybrid';
export type Trial = {id: string; sample: string; workflow: Workflow};
export type Stage = {trial: string; round: number; role: 'jev' | 'reasoning' | 'author'};
export type Outcome = 'accepted' | 'incomplete' | 'non-convergent';
export type Roles = {
  assess(stage: Stage, packet: Packet): Promise<unknown>;
  revise(stage: Stage, packet: Packet, review: Judgment): Promise<string>;
};
export type Usage = {input?: number; output?: number; cacheRead?: number; cacheWrite?: number};
export type Event =
  | {kind: 'failure'; trial: string; reason: 'generation-error' | 'workflow-error'; ms: number}
  | {kind: 'generated'; trial: string; artifact: string; ms: number}
  | {kind: 'start'; trial: string; packetHash: string}
  | ({kind: 'request'; model: string; request: unknown; call: number; settings?: unknown} & Stage)
  | ({kind: 'response'; call: number; ms: number; usage: Usage | null; stopped: boolean; reason?: string; output: unknown} & Stage)
  | ({kind: 'assessment'; judgment: Judgment; governing: boolean; ms: number; packetHash: string; blocked?: string} & Stage)
  | ({kind: 'revision'; artifact: string; ms: number} & Stage)
  | {kind: 'end'; trial: string; outcome: Outcome; ms: number};
export type RecordEvent = (event: Event) => void;

export function digest(value: unknown) {
  return createHash('sha256').update(JSON.stringify(value)).digest('hex');
}

export async function runTrial(plan: Trial, initial: Packet, roles: Roles, record: RecordEvent, limit: number) {
  const start = performance.now();
  try {
    await trial(plan,initial,roles,record,limit);
  } catch (error) {
    record({kind:'failure',trial:plan.id,reason:'workflow-error',ms:performance.now()-start});
    throw error;
  }
}

export async function trial(plan: Trial, initial: Packet, roles: Roles, record: RecordEvent, limit: number) {
  const {id, workflow} = plan;
  const packet = structuredClone(initial);
  const start = performance.now();
  record({kind:'start', trial:id, packetHash:digest(packet)});
  function finish(outcome: Outcome) {
    record({kind:'end', trial:id, outcome, ms:performance.now()-start});
  }
  for (let round = 0; round <= limit; round++) {
    const assess = async (role: 'jev' | 'reasoning') => {
      const stage = {trial:id, round, role};
      const before = performance.now();
      const answer = await roles.assess(stage, structuredClone(packet));
      if (!validReview(answer)) throw Error('Unusable assessment');
      const judgment = answer;
      const governing = workflow !== 'hybrid' || role === 'reasoning' ||
        ('verdict' in judgment && judgment.verdict === 'PASSED');
      const blocked = governing && 'findings' in judgment ? repairBlocker(judgment,packet.rules,packet.state.artifact) : undefined;
      record({...stage, kind:'assessment', judgment, governing, blocked, ms:performance.now()-before, packetHash:digest(packet)});
      return {judgment, governing, blocked};
    };
    const first = await assess(workflow === 'reasoning' ? 'reasoning' : 'jev');
    const {judgment, blocked} = first.governing ? first : await assess('reasoning');
    if (blocked || 'incomplete' in judgment) return finish('incomplete');
    if (judgment.verdict === 'PASSED') return finish('accepted');
    if (round === limit) return finish('non-convergent');
    const stage: Stage = {trial:id, round, role:'author'};
    const before = performance.now();
    const artifact = await roles.revise(stage, structuredClone(packet), structuredClone(judgment));
    if (!artifact.trim()) throw Error('No revised artifact');
    record({...stage, kind:'revision', artifact, ms:performance.now()-before});
    if (artifact === packet.state.artifact) return finish('non-convergent');
    packet.state.artifact = artifact;
  }
}
