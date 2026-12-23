import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, basename } from 'node:path';
import { decisionInputs, decisionChecks } from './decisions.ts';
import { runTrial, digest } from './loop.ts';
import type { Event } from './loop.ts';
import { readJournal, report } from './report.ts';
import { conduct, loadStudy } from './study.ts';
import { analyze, blind, readStudy, score, seal, validateProtocol, verifyFixed } from './archive.ts';
import { publishable } from './tables.ts';
import { feedbackVersion } from '../artifact-review/feedback.ts';
import { editInstructions as reviewInstruction } from '../artifact-review/reasoning-judge.ts';
import { verify } from './verify.ts';

const help = `Compare System 2 authors and Jev, reasoning or hybrid decision reviewers.
Node 26, factory root. Run with node software/document-trials/compare.ts:
  node software/document-trials/compare.ts plan software/document-trials/example.json
  node software/document-trials/compare.ts run software/document-trials/example.json
  node software/document-trials/compare.ts run
  node software/document-trials/compare.ts report RUN_ID
  node software/document-trials/compare.ts blind RUN_ID PACKET.json
  node software/document-trials/compare.ts score RUN_ID SHEET.json
  node software/document-trials/compare.ts export RUN_ID NEW_DIRECTORY
  node software/document-trials/compare.ts verify DIRECTORY
  node software/document-trials/compare.ts --help

plan CONFIG: offline validation, model IDs, fingerprints, trials and maximum
calls before spending. Copy example.json or create JSON with these fields:
  spec: numbered Markdown path relative to CONFIG (## Requirements, - [R1] …)
  author, reviewer: exact subscription IDs; discover with pi --list-models
    under openai-codex (e.g. gpt-6.2-sol, gpt-6-luna). Jev: typesafe/jev-latest.
  workflows: nonempty array of distinct "jev", "reasoning", "hybrid".
    Hybrid trusts a pass; a fresh reasoning judgment replaces a non-pass.
  repetitions: positive integer; maxRepairs: nonnegative integer.
  companions: map declared domain paths to their full text, e.g. {} if none.
  peers: {} or {"decisions/0001-name.md":{"text":"…","approval":"unknown"}}
    when peers are declared. Approval: approved, draft or unknown.
  cases: nonempty array of {"path":"decisions/0042-name.md","intent":"…",
    "facts":"…"}; optional "draft" is the complete text instead of generation.
    One generated draft per case and repetition is shared across workflows.
Only send approved material. Use the plan to check study size and spend.
run CONFIG: live authorized subscriptions only. Sends spec, facts, companions
and drafts to chosen models. Verify plan limits and disable paid extras first.
Requires devcontainer Pi SDK and authorized Jev and/or Codex access. No
software tasks. Without CONFIG run the original fixed six draft comparisons.
RUN_ID is printed on stderr; stdout is JSON. Private inputs and outputs live
under ~/.factory-traces/document-trials/RUN_ID. Never publish the archive.
report: offline after exit. Accepted means reviewer pass, not correctness.
Null costs/usage are unknown. Unfinished work is interrupted or not-started.
A torn last journal line is ignored with a warning. Legacy reports use scores.json.
blind: create a private randomized scoring packet without workflow labels.
score: return the whole packet with only sheet edited. Preserve run, mapping
and rating IDs, supply scorer, boolean correct and reason per ID; no overwrite. Keep answers away from participants.
export: offline CSVs and aggregate JSON. Unsealed runs are provisional; only
sealed runs can be scored. Stop the runner before inspecting its files.
Unscored rows stay unknown. Inspect the output before any public sharing.
verify DIRECTORY: recalculate the exported totals offline from the CSV files.
Exit 0: completed operation, even for unfavorable judgments; 1: setup,
provider, archive or scoring failure; 2: invalid invocation or configuration.`;

const root = join(homedir(),'.factory-traces','document-trials');
const [action, id, file, ...extra] = process.argv.slice(2);
const print = (x:unknown) => console.log(JSON.stringify(x,null,2));

async function show(directory: string) {
  const plan = JSON.parse(readFileSync(join(directory,'plan.json'),'utf8'));
  const checksum=join(directory,'plan.sha256');
  const structured=plan.settings?.feedbackVersion!==undefined || plan.fixedRepairPolicy!==undefined;
  if ((structured || existsSync(checksum)) && digest(plan)!==readFileSync(checksum,'utf8'))
    throw Error('Changed run plan');
  if (plan.format) return print(analyze(directory,await readStudy(directory)));
  const events = readJournal(readFileSync(join(directory,'events.jsonl'),'utf8'), message => console.error(message));
  validateProtocol(plan.settings,events);
  if (structured) await verifyFixed(plan,events);
  const key = join(directory,'scores.json');
  const scores = existsSync(key) ? JSON.parse(readFileSync(key,'utf8')) : [];
  print(report(plan,events,decisionChecks,scores));
}

async function run(study?:ReturnType<typeof loadStudy>) {
  const {settings, liveRoles, generateInstruction} = await import('./models.ts');
  const inputs = study ?? await decisionInputs();
  const sources = Object.fromEntries(['compare.ts','loop.ts','models.ts','report.ts','decisions.ts','study.ts','archive.ts','tables.ts',
    '../artifact-review/feedback.ts','../artifact-review/jev-judge.ts','../artifact-review/reasoning-judge.ts','../artifact-review/review-path.mjs',
    '../artifact-review/decision-cases.mjs','../artifact-review/review-result.ts'].map(file =>
    [file,digest(readFileSync(new URL(file,import.meta.url),'utf8'))]));
  const sdk = JSON.parse(readFileSync(new URL('../package.json',import.meta.resolve('@earendil-works/pi-coding-agent')),'utf8')).version;
  const selection = study && {author:study.author,reviewer:study.reviewer,writes:study.generate.length>0 || study.limit>0,
    jev:study.trials.some(t=>t.workflow!=='reasoning'),reasoning:study.trials.some(t=>t.workflow!=='jev')};
  const record = (e: Event) => appendFileSync(journal,JSON.stringify(e)+'\n',{flush:true});
  const {roles, configuration, generate} = await liveRoles(record,selection);
  const plan = {...inputs, limit:study?.limit ?? 3, settings:{...settings,feedbackVersion,author:study?.author ?? settings.author,generateInstruction,reviewInstruction},
    sources, configuration, sdk, started:new Date().toISOString(), node:process.version};
  mkdirSync(root,{recursive:true,mode:0o700});
  const directory = mkdtempSync(join(root,'run-'));
  const journal = join(directory,'events.jsonl');
  writeFileSync(join(directory,'plan.json'),JSON.stringify(plan,null,2),{flag:'wx'});
  writeFileSync(join(directory,'plan.sha256'),digest(plan),{flag:'wx'});
  writeFileSync(journal,'',{flag:'wx'});
  console.error('RUN_ID',basename(directory));
  if (study) {
    await conduct(study,roles,generate,record);
    await seal(directory);
  } else {
    for (const t of plan.trials) await runTrial(t,plan.samples[t.sample],roles,record,plan.limit);
  }
  await show(directory);
}

async function main() {
  process.umask(0o077);
  if (action==='--help' && id===undefined) return console.log(help);
  if (action==='run' && id===undefined) return run();
  if (action==='verify' && id && !file && !extra.length) return print(verify(id));
  if ((action==='plan'||action==='run') && id && !file && !extra.length) {
    let study;
    try { study=loadStudy(id); }
    catch (error) {
      console.error('Invalid experiment configuration:', error instanceof Error ? error.message : 'invalid');
      process.exitCode=2;
      return;
    }
    if (action==='run') return run(study);
    const {samples,...preview}=study;
    return print({...preview,classifier:study.trials.some(t=>t.workflow!=='reasoning')?'typesafe/jev-latest':null,packets:Object.fromEntries(Object.entries(samples).map(([k,v])=>[k,digest(v)]))});
  }
  if (id && /^run-[A-Za-z0-9]{6}$/.test(id) && !extra.length) {
    const directory=join(root,id);
    if (action==='report' && !file) return show(directory);
    if (file && ['blind','score','export'].includes(action)) {
      const archive=await readStudy(directory);
      if (action==='score') return print(score(directory,archive,JSON.parse(readFileSync(file,'utf8'))));
      if (action==='export') return print(publishable(file,archive,analyze(directory,archive)));
      writeFileSync(file,JSON.stringify(blind(directory,archive),null,2),{flag:'wx'});
      return print({packet:file});
    }
  }
  console.error(help);
  process.exitCode=2;
}

try { await main(); }
catch (error) {
  console.error('Operation failed:',error instanceof Error ? error.message : 'unknown error');
  process.exitCode=1;
}
