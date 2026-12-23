const {After, Given, When, Then} = require('@cucumber/cucumber');
const {spawnSync} = require('node:child_process');
const {mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync} = require('node:fs');
const {homedir, tmpdir} = require('node:os');
const {join} = require('node:path');
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');

function run(world, ...args) {
  const r = spawnSync(process.execPath, [join(__dirname,'compare.ts'),...args],
    {encoding:'utf8',env:{HOME:world.home}});
  assert.equal(r.status,0,r.stderr);
  return r.stdout;
}

After(function () {
  if (this.home) rmSync(this.home,{recursive:true,force:true});
});

When('I start the authorized live comparison',{timeout:600000},function () {
  assert.equal(process.env.DOCUMENT_LIVE,'authorized');
  const r=spawnSync(process.execPath,[join(__dirname,'compare.ts'),'run'],{encoding:'utf8',timeout:580000});
  assert.equal(r.status,0,r.stderr);
  this.id=r.stderr.match(/RUN_ID (run-[A-Za-z0-9]{6})/)[1];
  this.records=JSON.parse(r.stdout);
  console.log('RUN_ID',this.id);
});

Then('the run creates its own six-trial archive with matching code, settings and model calls',function () {
  const dir=join(homedir(),'.factory-traces','document-trials',this.id);
  const plan=JSON.parse(readFileSync(join(dir,'plan.json'),'utf8'));
  assert.equal(plan.trials.length,6);
  assert.ok(plan.sdk);
  assert.equal(plan.fixedRepairPolicy,'structured-only-v1');
  for(const [file,hash] of Object.entries(plan.sources)){
    assert.equal(createHash('sha256').update(JSON.stringify(readFileSync(join(__dirname,file),'utf8'))).digest('hex'),hash);
  }
  const events=readFileSync(join(dir,'events.jsonl'),'utf8').trim().split('\n').map(line=>JSON.parse(line));
  for(const e of events.filter(e=>e.kind==='request')){
    assert.equal(e.model,plan.configuration[e.role].model);
    assert.equal(e.settings.maxRetries,0);
    assert.equal(e.settings.reasoning,plan.configuration[e.role].reasoning ?? null);
  }
  assert.equal(this.records.length,6);
  assert.equal(events.filter(e=>e.kind==='end').length,6);
  assert.equal(require('node:fs').statSync(dir).mode & 0o077,0);
});

When('I ask for comparison help in an empty home',function () {
  this.home = mkdtempSync(join(tmpdir(),'help-'));
  this.output = run(this,'--help');
});

Then('I see how to run, inspect and interpret results without creating an archive',function () {
  for (const phrase of ['compare.ts run','report RUN_ID','subscriptions','Exit 0','1:', '2:', 'Private']) {
    assert.ok(this.output.includes(phrase));
  }
  assert.deepEqual(readdirSync(this.home),[]);
});

Given('the six planned decision trials in the private run',function () {
  const id = process.env.DOCUMENT_RUN;
  assert.match(id ?? '',/^run-[A-Za-z0-9]{6}$/, 'Set DOCUMENT_RUN to an existing run identifier');
  const root = join(homedir(),'.factory-traces','document-trials',id);
  this.archive = root;
  this.plan = JSON.parse(readFileSync(join(root,'plan.json'),'utf8'));
  this.events = readFileSync(join(root,'events.jsonl'),'utf8').trim().split('\n').map(line=>JSON.parse(line));
  assert.equal(this.plan.trials.length,6);
  this.home = mkdtempSync(join(tmpdir(),'audit-'));
  this.inspect = (rows,tail='',scored=true,legacy=false) => {
    const dir = join(this.home,'.factory-traces','document-trials',id);
    mkdirSync(dir,{recursive:true,mode:0o700});
    const {samples,trials,limit}=this.plan;
    const plan=legacy ? {samples,trials,limit} : this.plan;
    writeFileSync(join(dir,'plan.json'),JSON.stringify(plan),{mode:0o600});
    if (plan.settings?.feedbackVersion) {
      writeFileSync(join(dir,'plan.sha256'),readFileSync(join(root,'plan.sha256')),{mode:0o600});
    }
    if (scored && !tail) writeFileSync(join(dir,'scores.json'),readFileSync(join(root,'scores.json')),{mode:0o600});
    writeFileSync(join(dir,'events.jsonl'),rows.map(e=>JSON.stringify(e)+'\n').join('')+tail,{mode:0o600});
    this.records = JSON.parse(run(this,'report',id));
  };
});

When('I use the report command without model access',function () {
  this.inspect(this.events);
});

function independentRequest(request, systemPrompt, state) {
  assert.deepEqual(request,{
    systemPrompt,
    messages:[{role:'user',content:JSON.stringify(state),timestamp:request.messages[0].timestamp}],
  });
}

function checkCases(plan) {
  const {first,second}=plan.samples;
  const good=first.state.artifact;
  const cost=' Running both environments during the check consumes extra storage.';
  assert.ok(good.includes(cost));
  assert.doesNotMatch(good,/^Status:/m);
  assert.equal(second.state.artifact,good.replace(cost,'').replace('\n','\nStatus: Active\n'));
  const fingerprints=Object.values(plan.samples).map(packet=>createHash('sha256').update(JSON.stringify(packet)).digest('hex'));
  const original=['b0e1595d1ea5ad4fb4b1cf18002f9b8993bd677e5d2354f0cc7a898bd5fc243b','1a443daa6be52c34174dbb6de740a26174967ec377aa31ad423eebb4a8a55d86'];
  const withIntent=['875ae357cc072ab8af3bc9ffd8a8fab998c3c25a9a64fefe0dff40f0f41b4fd8','fa38787f0c16862fd8521b0e3ea3213f2987c6e3927963f2fa404c04c0094d82'];
  assert.deepEqual(fingerprints,first.state.context.facts.startsWith('The agreed permanent') ? withIntent : original);
}

Then('all arms start from the same document and evidence per case',function () {
  checkCases(this.plan);
  const contaminated=structuredClone(this.plan);
  contaminated.samples.second.state.context.facts+=' Expected rejection: R3 and R5.';
  assert.throws(()=>checkCases(contaminated));
  const oneDefect=structuredClone(this.plan);
  oneDefect.samples.second.state.artifact=oneDefect.samples.first.state.artifact.replace('\n','\nStatus: Active\n');
  assert.throws(()=>checkCases(oneDefect));
  const baseline = this.events.find(e=>e.kind==='request' && e.role==='reasoning' &&
    this.plan.trials.some(t=>t.id===e.trial && t.workflow==='reasoning'));
  assert.ok(baseline.request.systemPrompt);
  let testedLeak = false;
  assert.equal(this.records.length,6);
  for (const [sample, packet] of Object.entries(this.plan.samples)) {
    const rows = this.records.filter(r=>r.sample===sample);
    assert.deepEqual(rows.map(r=>r.workflow).sort(),['hybrid','jev','reasoning']);
    const expected = createHash('sha256').update(JSON.stringify(packet)).digest('hex');
    for(const r of rows) {
      const first = this.events.find(e=>e.trial===r.id && e.kind==='assessment');
      assert.equal(first.packetHash,expected);
      let state = packet.state;
      for (const e of this.events.filter(e=>e.trial===r.id)) {
        if (e.kind==='revision') state = {...state, artifact:e.artifact};
        if (e.kind!=='request') continue;
        if (e.role==='reasoning') {
          independentRequest(e.request,baseline.request.systemPrompt,state);
          if (r.workflow==='hybrid' && !testedLeak) {
            const leaked = structuredClone(e.request);
            leaked.messages.push({role:'user',content:'Prior review: FAILED'});
            assert.throws(()=>independentRequest(leaked,baseline.request.systemPrompt,state));
            testedLeak = true;
          }
        }
        const sent = e.request.state ?? JSON.parse(e.request.messages[0].content);
        assert.deepEqual(e.role==='author' ? sent.state : sent,state);
      }
      assert.equal(r.finalHash,createHash('sha256').update(JSON.stringify(state.artifact)).digest('hex'));
      const text = state.artifact;
      assert.equal(r.checks.noStatus,!/^Status:/mi.test(text));
      assert.equal(r.checks.mentionsStorage,/storage|space/i.test(text.split('## Consequences')[1]??''));
      const policy = s => s.split('## Consequences')[0].replace(/^Status: Active\n/m,'').trim();
      assert.equal(r.checks.unchangedPolicy,policy(text)===policy(packet.state.artifact));
      assert.equal(r.checks.retainsBenefit,text.includes('The original remains available if recovery fails.'));
    }
  }
  assert.ok(testedLeak,'This commissioning walkthrough needs an escalated case');
});

When('I replay a copy with an unchanged author response and repair budget remaining',function () {
  const attempt=this.events.find(e=>e.kind==='revision' && e.round===0);
  assert.ok(attempt && this.plan.limit>1);
  this.unchanged=attempt.trial;
  const author=this.events.find(e=>e.trial===attempt.trial && e.kind==='request' && e.role==='author');
  const original=JSON.parse(author.request.messages[0].content).state.artifact;
  const index=this.events.indexOf(attempt);
  const response=this.events[index-1];
  assert.equal(response.call,author.call);
  response.output=[{type:'text',text:original}];
  attempt.artifact=original;
  this.events=this.events.filter((e,i)=>i<=index || e.trial!==attempt.trial || e.kind==='end');
  this.events.find(e=>e.trial===attempt.trial && e.kind==='end').outcome='non-convergent';
  this.inspect(this.events,'',false);
});

Then('the unchanged attempt is non-convergent without another review',function () {
  const row=this.records.find(r=>r.id===this.unchanged);
  assert.equal(row.outcome,'non-convergent');
  assert.equal(row.revisions,0);
  assert.equal(row.unchangedAttempts,1);
  assert.ok(row.routes.every(stage=>stage.round===0));
});

Then('the hybrid forwards only non-passes for an independent assessment',function () {
  for(const r of this.records) {
    const roles = r.routes.map(s=>s.role);
    for (const stage of r.routes) {
      const escalated = r.workflow==='hybrid' && stage.role==='jev' && stage.result!=='PASSED';
      assert.equal(stage.governing,!escalated);
    }
    const last = r.routes.at(-1);
    assert.equal(last.governing,true);
    if (last.blocked || last.result==='incomplete') assert.equal(r.outcome,'incomplete');
    else if (last.result==='PASSED') assert.equal(r.outcome,'accepted');
    else {
      if (r.unchangedAttempts) assert.ok(last.round<this.plan.limit);
      else assert.equal(last.round,this.plan.limit);
      assert.equal(r.outcome,'non-convergent');
    }
    if (r.workflow !== 'hybrid') assert.ok(roles.every(role=>role===r.workflow));
    else for (const [i,stage] of r.routes.entries()) {
      if(stage.role==='reasoning') {
        assert.equal(r.routes[i-1].role,'jev');
        assert.notEqual(r.routes[i-1].result,'PASSED');
        assert.equal(r.routes[i-1].round,stage.round);
      } else if(stage.result!=='PASSED') {
        assert.equal(r.routes[i+1].role,'reasoning');
      } else assert.equal(i,r.routes.length-1);
    }
  }
});

Then('each revision follows the governing rejection and returns for fresh review',function () {
  assert.ok(this.records.some(r=>r.revisions+r.unchangedAttempts>0));
  for(const r of this.records) {
    const events=this.events.filter(e=>e.trial===r.id);
    const revisions=events.filter(e=>e.kind==='revision');
    assert.equal(revisions.length,r.revisions+r.unchangedAttempts);
    assert.ok(revisions.length<=3);
    for(const e of revisions) {
      const calls=events.filter(c=>c.kind==='request');
      const assessment=events.find(c=>c.kind==='assessment' && c.round===e.round && c.governing);
      const judgment=assessment.judgment;
      assert.equal(judgment.verdict,'FAILED');
      assert.ok(!assessment.blocked);
      const author=calls.find(c=>c.role==='author' && c.round===e.round);
      const payload=JSON.parse(author.request.messages[0].content);
      const {artifact}=payload.state;
      const sections=['Context','Decision','Consequences'];
      if (!this.plan.fixedRepairPolicy && this.plan.configuration && /^# DR-0042: \S/.test(artifact) && sections.every(s=>artifact.includes('## '+s))) {
        assert.ok(!judgment.findings.some(f=>/^R2\b/.test(f.requirement)));
      }
      assert.deepEqual(payload.review,judgment);
      const next=calls.find(c=>c.round===e.round+1);
      if (e.artifact===artifact) {
        assert.equal(r.outcome,'non-convergent');
        assert.equal(r.unchangedAttempts,1);
        assert.equal(events.at(-2),e);
        assert.equal(next,undefined);
        continue;
      }
      assert.ok(next,'Changed text requires fresh review');
      const state=next.request.state ?? JSON.parse(next.request.messages[0].content);
      assert.deepEqual(state,{...payload.state,artifact:e.artifact});
    }
  }
});

Then('measured calls and usage match the journal separately from acceptance and correctness',function () {
  for (const r of this.records) {
    const events=this.events.filter(e=>e.trial===r.id);
    const calls=events.filter(e=>e.kind==='request');
    assert.equal(r.calls,calls.length);
    assert.ok(r.elapsedMs>=r.firstReviewMs && r.firstReviewMs>0);
    assert.equal(r.dollars,null);
    assert.ok(r.checks);
    assert.equal(r.outcome,events.at(-1).outcome);
    assert.equal(r.elapsedMs,events.at(-1).ms);
    assert.equal(r.firstReviewMs,events.filter(e=>e.kind==='assessment'&&e.round===0).reduce((s,e)=>s+e.ms,0));
    assert.deepEqual(r.usage.map(m=>m.model).sort(),[...new Set(calls.map(c=>c.model))].sort());
    for (const m of r.usage) {
      const measurements=calls.filter(c=>c.model===m.model).map(c=>events.find(e=>e.kind==='response' && e.call===c.call));
      assert.equal(m.calls,measurements.length);
      assert.equal(m.ms,measurements.reduce((n,e)=>n+e.ms,0));
      for(const k of ['input','output']) {
        const values=measurements.map(e=>e.usage?.[k]);
        assert.equal(m[k],values.every(Number.isFinite)?values.reduce((n,v)=>n+v,0):null);
      }
    }
  }
});

Then('each final artifact has a separate assessment tied to its exact text',function () {
  const scores=JSON.parse(readFileSync(join(this.archive,'scores.json'),'utf8'));
  assert.deepEqual(scores.map(s=>s.hash).sort(),[...new Set(this.records.map(r=>r.finalHash))].sort());
  for(const score of scores) {
    assert.equal(typeof score.correct,'boolean');
    assert.ok(score.scorer && score.reason.trim());
    for(const row of this.records.filter(r=>r.finalHash===score.hash)){
      assert.equal(row.correctness,score.correct?'correct':'incorrect');
      assert.deepEqual(row.assessment,score);
    }
  }
});

When('I request an invalid invocation and a missing archive',function () {
  this.home=mkdtempSync(join(tmpdir(),'exit-'));
  this.statuses=[['invalid'],['report','run-000000']].map(args=>
    spawnSync(process.execPath,[join(__dirname,'compare.ts'),...args],{env:{HOME:this.home}}).status);
});

Then('the commands exit 2 and 1 respectively without creating a run',function () {
  assert.deepEqual(this.statuses,[2,1]);
  assert.deepEqual(readdirSync(this.home),[]);
});

When('I report a simulated clarification hold, exhausted repairs and an overturned rejection',async function () {
  const {trial,digest}=await import('./loop.ts');
  const held={verdict:'FAILED',findings:[{requirement:'R7 implementation detail',evidence:'Decision',change:'Move restore steps out of the policy.'}]};
  const first=this.plan.trials[0];
  const packetHash=digest(this.plan.samples[first.sample]);
  const events=[
    {kind:'start',trial:first.id,packetHash},
    {kind:'assessment',trial:first.id,round:0,role:'jev',judgment:held,governing:true,ms:1,packetHash,
      blocked:'An implementation-detail objection may remove a binding recovery condition. Clarify before repair.'},
    {kind:'end',trial:first.id,outcome:'incomplete',ms:2},
  ];
  const fail={verdict:'FAILED',findings:[{requirement:'R5',evidence:'Consequences',change:'Explain the missing cost.',edit:{operation:'add',target:'## Consequences'}}]};
  for(const t of this.plan.trials.slice(1,3)) {
    await trial(t,this.plan.samples[t.sample],{
      async assess(stage) {
        if(t.workflow==='hybrid' && stage.role==='reasoning') return {verdict:'PASSED'};
        return fail;
      },
      async revise(_,packet){
        assert.equal(t.workflow,'reasoning');
        return packet.state.artifact+'\nAdditional explanation.\n';
      }
    },e=>events.push(e),this.plan.limit);
  }
  const legacyRows=structuredClone(events);
  for (const row of legacyRows) {
    if (row.kind==='assessment') for (const finding of row.judgment.findings ?? []) delete finding.edit;
  }
  this.inspect(legacyRows,'',false,true);
});

Then('the report succeeds with no repair for the hold, three edits for exhaustion and acceptance without repair when Luna overturns Jev',function () {
  const [held,exhausted,overturned]=this.records;
  assert.equal(held.outcome,'incomplete');
  assert.equal(held.revisions,0);
  assert.equal(held.routes.length,1);
  assert.equal(held.routes[0].result,'FAILED');
  assert.equal(held.routes[0].governing,true);
  assert.equal(held.routes[0].blocked,'An implementation-detail objection may remove a binding recovery condition. Clarify before repair.');
  assert.equal(exhausted.outcome,'non-convergent');
  assert.equal(exhausted.revisions,3);
  assert.equal(overturned.outcome,'accepted');
  assert.equal(overturned.revisions,0);
  assert.deepEqual(overturned.routes.map(r=>[r.result,r.governing]),[['FAILED',false],['PASSED',true]]);
});

When('I report a copy ending at the first request',function () {
  this.inspect(this.events.slice(0,this.events.findIndex(e=>e.kind==='request')+1),'{"kind":"res');
});

Then('one trial is interrupted with unknown usage and the other five never started',function () {
  const [first,...rest]=this.records;
  assert.equal(first.outcome,'interrupted');
  assert.equal(first.correctness,'unscored');
  assert.equal(first.attempts,1);
  assert.equal(first.calls,null);
  assert.equal(first.usage[0].calls,null);
  assert.equal(first.usage[0].input,null);
  assert.equal(rest.length,5);
  assert.ok(rest.every(r=>r.outcome==='not-started'));
});
