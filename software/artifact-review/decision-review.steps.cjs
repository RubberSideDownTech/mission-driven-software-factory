const {BeforeAll, Given, When, Then, setDefaultTimeout} = require('@cucumber/cucumber');
const assert = require('node:assert/strict');

setDefaultTimeout(120000);

let runtime, registry, makeJudge, cases, assessCase, register;
BeforeAll(async function () {
  const selection = process.env.DECISION_EVAL;
  assert.ok(['jev', 'reasoning'].includes(selection), 'Set DECISION_EVAL only for an authorized live evaluation');
  const sdk = await import('@earendil-works/pi-coding-agent');
  register = (await import('../../.pi/extensions/artifact-review.ts')).default;
  runtime = await sdk.ModelRuntime.create();
  registry = new sdk.ModelRegistry(runtime);
  makeJudge = selection === 'jev'
    ? (await import('./jev-judge.ts')).makeJevJudge
    : (await import('./reasoning-judge.ts')).makeReasoningJudge;
  ({cases, assessCase} = await import('./decision-cases.mjs'));
});

Given('the {string} decision case', function (name) {
  this.example = cases[name];
  assert.ok(this.example);
});

async function submit(root, path) {
  require('node:child_process').execFileSync('git',['init','-q',root]);
  const commands = {}, records = [];
  register({
    registerCommand: (name, cmd) => { commands[name] = cmd; },
    appendEntry: (_, record) => records.push(record), on() {}, sendMessage() {},
  });
  await commands['review-decisions'].handler(process.env.DECISION_EVAL+' '+path, {cwd:root, modelRegistry:registry});
  assert.equal(records.length, 1);
  return records[0];
}

When('the selected evaluator reviews it', async function () {
  this.record = await assessCase(this.example, (state, rules) => {
    this.packet = {state, rules};
    return makeJudge(registry)(state, rules);
  }, submit);
});

Then(/^the result is (PASSED|FAILED|Incomplete) because of (.+)$/, function (expected, reason) {
  const {result} = this.record;
  assert.equal(result.verdict ?? 'Incomplete', expected);
  if (expected === 'Incomplete') {
    if (reason === 'missing references') assert.match(result.incomplete, /references\.md/);
    else {
      assert.match(result.incomplete, /approv/i);
      assert.match(result.incomplete, /0001-recovery/);
    }
    return;
  }
  const findings = result.findings ?? [];
  const ids = findings.map(f => f.requirement.split(' ')[0]).sort();
  assert.deepEqual(ids, reason.match(/R\d+/g) ?? []);
  if (ids.includes('R3')) assert.ok(findings.some(f => /Status/i.test(f.evidence)));
  if (reason.includes('decider')) {
    const corrections = findings.map(f => f.change.split('). ')[0]);
    assert.ok(corrections.some(s => /remove.*Status: Active/i.test(s)));
    assert.ok(corrections.some(s => /remove.*Decider: Office/i.test(s)));
    assert.equal(new Set(corrections).size,2);
  }
  if (ids.includes('R10')) {
    assert.ok(findings.some(f => /link.*Restorer/i.test(f.change)));
    if (reason.includes('SafePoint')) assert.ok(findings.some(f => /define.*SafePoint/i.test(f.change)));
    else assert.ok(findings.some(f => /link.*Ledger/i.test(f.change)));
  }
  const locations = {R2: /DR-0043|Empty artifact/, R10: /Restorer|Ledger|SafePoint/, R3: /Status|Decider/i, R5: /Consequences|available|recovery fails/i, R7: /paragraph|page two/i, R12: /restore|recovery|0001/};
  for (const f of findings) {
    const id = f.requirement.split(' ')[0];
    assert.match(f.evidence, locations[id]);
    assert.ok(f.change.trim());
    if (id === 'R2' && reason.includes('heading')) {
      assert.match(f.change,/0042/);
      assert.match(f.change,/heading/i);
      assert.doesNotMatch(f.change,/rename (the )?file/i);
    }
    if (id === 'R5') {
      assert.match(f.change, /^Explain the missing cost or risk/i);
      if (reason.includes('without extra')) assert.match(f.change,/restore.*representative record/i);
      else assert.match(f.change, /storage|space/i);
    }
    if (id === 'R7') assert.match(f.change, /move.*implementation documentation/i);
    if (id === 'R12') assert.match(f.evidence+' '+f.change, /0001-recovery/);
  }
});

When('a fresh doer applies that one judgment', async function () {
  const model = registry.find('openai-codex', 'gpt-6.2-sol');
  assert.ok(model && registry.isUsingOAuth(model), 'Subscription doer unavailable');
  const request = {state: this.packet.state, review: this.record.result};
  const message = await runtime.completeSimple(model, {
    systemPrompt: 'Revise the artifact under its supplied specification and facts using the review. Use a minimal patch: copy every unaffected character verbatim, including formatting. Do not rephrase correct material. Return only the complete Markdown document without an outer fence.',
    messages: [{role: 'user', content: JSON.stringify(request), timestamp: Date.now()}],
  }, {reasoning: 'medium', signal: AbortSignal.timeout(90000), maxRetries: 0});
  assert.equal(message.stopReason, 'stop');
  this.revision = message.content.filter(c => c.type === 'text').map(c => c.text).join('');
});

Then('the status is removed and the storage cost explained without changing the policy', function () {
  assert.doesNotMatch(this.revision, /^Status:/mi);
  assert.match(this.revision.split('## Consequences')[1] ?? '', /storage|space/i);
  const preserved = this.example.artifact.replace(/^Status: Active\n/m, '').trimEnd();
  assert.ok(this.revision.startsWith(preserved), 'An unrelated passage changed');
  const addition = this.revision.slice(preserved.length).trim();
  assert.match(addition, /(?:requires?|needs?|uses?|consumes?|costs?|means?|takes?|pays?|provides?).*(storage|space)|(?:storage|space).*(required|needed|cost)/i);
  assert.doesNotMatch(addition, /\b(no|not|never|except|unless|skip|retire|instead|always)\b|^#/im);
  assert.equal(addition.split(/(?<=[.!?])\s+/).length, 1);
});

Then('a fresh review passes against the same contract and evidence', async function () {
  const record = await assessCase({...this.example, artifact: this.revision}, (state, rules) => {
    assert.deepEqual(rules, this.packet.rules);
    assert.deepEqual(state, {...this.packet.state, artifact: this.revision});
    return makeJudge(registry)(state, rules);
  });
  assert.deepEqual(record.result, {verdict: 'PASSED'});
});
