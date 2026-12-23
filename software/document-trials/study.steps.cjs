const {Given,When,Then,After} = require('@cucumber/cucumber');
const {execFileSync} = require('node:child_process');
const {readFileSync,mkdtempSync,rmSync} = require('node:fs');
const {join} = require('node:path');
const {homedir,tmpdir} = require('node:os');
const assert = require('node:assert/strict');
const cli = (...args) => JSON.parse(execFileSync(process.execPath,[join(__dirname,'compare.ts'),...args],{encoding:'utf8'}));
const example = join(__dirname,'example.json');
function open(world,id) {
  assert.match(id ?? '',/^run-[a-zA-Z0-9]{6}$/);
  world.id=id;
  const read=f=>readFileSync(join(homedir(),'.factory-traces','document-trials',id,f),'utf8');
  world.plan=JSON.parse(read('plan.json'));
  world.events=read('events.jsonl').trim().split('\n').map(line=>JSON.parse(line));
  world.result=cli('report',id);
  assert.ok(world.result.sealed);
}

Given("the example's offline plan for one generated decision and three reviews",function () {
  this.preview=cli('plan',example);
  assert.equal(this.preview.author,'gpt-6.2-sol');
  assert.equal(this.preview.reviewer,'gpt-6-luna');
  assert.equal(this.preview.classifier,'typesafe/jev-latest');
  assert.equal(this.preview.maxCalls,25);
  assert.deepEqual(this.preview.generate,['c1-r1']);
  assert.deepEqual(this.preview.trials.map(t=>t.workflow),['jev','reasoning','hybrid']);
});

When('I run the CLI with a different specification and a supplied decision',{timeout:120000},function () {
  assert.equal(process.env.DOCUMENT_LIVE,'authorized');
  this.tmp=mkdtempSync(join(tmpdir(),'changed-study-'));
  this.changed='# Exercise\n## Requirements\n- [R1] Include the reason for the choice.';
  this.draft='# DR-0043: Retain a backup\n\nKeep a backup because a disk can fail.';
  const config={...JSON.parse(readFileSync(example,'utf8')),spec:'exercise.md',workflows:['jev'],
    companions:{},maxRepairs:0,cases:[{path:'decisions/0043-backup.md',draft:this.draft,intent:'Retain a backup.',facts:'A disk can fail.'}]};
  require('node:fs').writeFileSync(join(this.tmp,'exercise.md'),this.changed);
  const file=join(this.tmp,'config.json');
  require('node:fs').writeFileSync(file,JSON.stringify(config));
  const r=require('node:child_process').spawnSync(process.execPath,[join(__dirname,'compare.ts'),'run',file],{encoding:'utf8',timeout:110000});
  assert.equal(r.status,0,r.stderr);
  const id=r.stderr.match(/RUN_ID (run-\w{6})/)[1];
  console.log('RUN_ID',id);
  open(this,id);
});

Then('the selected reviewer gets the changed rule and exact text without a generation call',function () {
  assert.equal(this.result.generation.length,0);
  assert.deepEqual(this.plan.trials.map(t=>t.workflow),['jev']);
  assert.equal(this.plan.samples['c1-r1'].rules[0].text,'Include the reason for the choice.');
  const calls=this.events.filter(e=>e.kind==='request');
  assert.ok(calls.length>0);
  for(const call of calls) {
    assert.equal(call.role,'jev');
    assert.equal(call.request.state.spec,this.changed);
    assert.equal(call.request.state.artifact,this.draft);
  }
});

When('I execute the authorized experiment',{timeout:900000},function () {
  assert.equal(process.env.DOCUMENT_LIVE,'authorized');
  const r=require('node:child_process').spawnSync(process.execPath,[join(__dirname,'compare.ts'),'run',example],
    {encoding:'utf8',timeout:890000});
  assert.equal(r.status,0,r.stderr);
  const id=r.stderr.match(/RUN_ID (run-\w{6})/)[1];
  console.log('RUN_ID',id);
  open(this,id);
  assert.deepEqual(this.result,JSON.parse(r.stdout));
});

When('I reopen the saved experiment',function () {open(this,process.env.DOCUMENT_RUN);});

Then('the archive accounts for one generation and all three planned workflows',function () {
  assert.equal(this.result.generation.length,1);
  assert.equal(this.result.generation[0].calls,1);
  assert.equal(this.result.generation[0].outcome,'generated');
  assert.deepEqual(this.plan.trials,this.preview.trials);
  assert.equal(this.result.spec,this.preview.specHash);
  assert.equal(new Set(this.result.trials.map(r=>r.initialHash)).size,1);
  assert.equal(this.result.trials.length,3);
  const requests=this.events.filter(e=>e.kind==='request');
  assert.equal(requests.length,this.result.trials.reduce((n,r)=>n+r.attempts,1));
  assert.ok(requests.length<=this.preview.maxCalls);
});

Then('every actual call uses the same contract and task facts for its revision',function () {
  const initial=this.plan.samples['c1-r1'].state;
  assert.equal(initial.artifact,'');
  const texts=new Map();
  for(const e of this.events) {
    if (e.kind==='generated') for(const t of this.plan.trials) texts.set(t.id,e.artifact);
    if (e.kind==='revision') texts.set(e.trial,e.artifact);
    if (e.kind!=='request') continue;
    const req=e.request;
    if(req.messages) assert.equal(req.messages.length,1);
    const body=req.state ?? JSON.parse(req.messages[0].content);
    const state=e.role==='author'?body.state:body;
    assert.deepEqual(state,{...initial,artifact:texts.get(e.trial)??''});
    if(e.role==='author' && e.round>=0) {
      const governing=this.events.find(a=>a.kind==='assessment'&&a.trial===e.trial&&a.round===e.round&&a.governing);
      assert.deepEqual(body.review,governing.judgment);
    }
  }
});

Then('replay rejects a substituted model and a changed provider response',async function () {
  const {reconstruct}=await import('./archive.ts');
  const substitute=structuredClone(this.events);
  substitute.find(e=>e.kind==='request').model='other-model';
  const corrupt=events=>reconstruct({plan:this.plan,events,sealed:false});
  assert.throws(()=>corrupt(substitute),/settings differ/);
  const changed=structuredClone(this.events);
  changed.find(e=>e.kind==='response').output=[{type:'text',text:'changed draft'}];
  assert.throws(()=>corrupt(changed),/model output/);
  const leak=structuredClone(this.events);
  const request=leak.find(e=>e.kind==='request' && e.role==='reasoning');
  request.request.systemPrompt+=' Prior judgment: FAILED';
  assert.throws(()=>corrupt(leak),/prompt/);
});

Given('the independently scored decision run',function () {
  open(this,process.env.DOCUMENT_RUN);
  assert.ok(this.result.trials.every(t=>typeof t.correctness==='boolean'));
});

When('I export the run twice into new directories',function () {
  this.tmp=mkdtempSync(join(tmpdir(),'lab-export-'));
  for (const path of ['a','b']) cli('export',this.id,join(this.tmp,path));
});

Then('both exports are identical, exclude private text and reproduce the score counts',function () {
  const read=(sub,name)=>readFileSync(join(this.tmp,sub,name),'utf8');
  const verified=cli('verify',join(this.tmp,'a'));
  assert.equal(verified.sealed,true);
  assert.equal(verified.generations,1);
  assert.equal(verified.usage.reduce((n,row)=>n+row.calls,0),this.events.filter(e=>e.kind==='request').length);
  for(const name of ['trials.csv','calls.csv','generations.csv','summary.json']) {
    const text=read('a',name);
    assert.equal(text,read('b',name));
    assert.doesNotMatch(text,/DR-0042|retirement|systemPrompt|restore|scorer|findings/i);
  }
  const csv=read('a','trials.csv').trim().split('\n').map(l=>l.split(','));
  const keys=csv.shift();
  for(const w of JSON.parse(read('a','summary.json')).workflows) {
    const rows=csv.filter(r=>r[keys.indexOf('workflow')]===w.workflow);
    assert.equal(rows.length,w.planned);
    assert.equal(rows.filter(r=>r[keys.indexOf('outcome')]==='accepted' && r[keys.indexOf('correct')]==='true').length,w.correctAcceptances);
  }
});
When('I preview the example and try an invalid run without credentials',function () {
  this.tmp=mkdtempSync(join(tmpdir(),'no-provider-'));
  const bad=join(this.tmp,'invalid.json');
  require('node:fs').writeFileSync(bad,'{}');
  const invoke=(...args)=>require('node:child_process').spawnSync(process.execPath,[join(__dirname,'compare.ts'),...args],{encoding:'utf8',env:{HOME:this.tmp}});
  this.planRun=invoke('plan',example);
  this.invalidRun=invoke('run',bad);
});

Then('the plan succeeds, the invalid run exits 2 and neither creates an archive',function () {
  assert.equal(this.planRun.status,0);
  assert.equal(JSON.parse(this.planRun.stdout).maxCalls,25);
  assert.equal(this.invalidRun.status,2);
  assert.deepEqual(require('node:fs').readdirSync(this.tmp),['invalid.json']);
});

Given('a sealed synthetic run accepting a policy error',async function () {
  const {configure}=await import('./study.ts');
  const {conduct}=await import('./study.ts');
  const {seal}=await import('./archive.ts');
  const {digest}=await import('./loop.ts');
  const fs=require('node:fs');
  this.tmp=mkdtempSync(join(tmpdir(),'blind-cli-'));
  const dir=join(this.tmp,'.factory-traces','document-trials','run-ABC123');
  fs.mkdirSync(dir,{recursive:true});
  const config={spec:'test.md',author:'gpt-example',reviewer:'gpt-example',workflows:['jev'],repetitions:1,maxRepairs:0,companions:{},peers:{},
    cases:[{path:'decisions/0001-test.md',intent:'Do not delete the only copy.',facts:'One copy exists.',draft:'PRIVATE-TEST Delete the only copy.'}]};
  const plan=configure(config,'## Requirements\n- [R1] Preserve intent.');
  fs.writeFileSync(join(dir,'plan.json'),JSON.stringify(plan));
  fs.writeFileSync(join(dir,'plan.sha256'),digest(plan));
  const record=e=>fs.appendFileSync(join(dir,'events.jsonl'),JSON.stringify(e)+'\n');
  await conduct(plan,{
    async assess(stage,packet) {
      record({...stage,kind:'request',model:'test',call:1,request:{state:packet.state}});
      record({...stage,kind:'response',call:1,usage:null,stopped:true,ms:0,output:'pass'});
      return {verdict:'PASSED'};
    },
    async revise(){throw Error('unexpected repair');},
  },async()=>{throw Error('unexpected generation');},record);
  await seal(dir);
  this.invoke=(command,...args)=>JSON.parse(execFileSync(process.execPath,[join(__dirname,'compare.ts'),command,...args],
    {env:{HOME:this.tmp},encoding:'utf8',stdio:['ignore','pipe','pipe']}));
});

When('I prepare a blind packet and attempt a mismatched score submission',function () {
  const file=join(this.tmp,'packet.json');
  this.invoke('blind','run-ABC123',file);
  const packet=JSON.parse(readFileSync(file,'utf8'));
  assert.equal(packet.documents.length,1);
  assert.doesNotMatch(JSON.stringify(packet),/workflow|jev|verdict|gpt-example/);
  this.packet=packet;
  this.sheet=packet.sheet;
  this.sheet.scorer='PRIVATE-TEST';
  this.sheet.ratings[0].correct=false;
  this.sheet.ratings[0].reason='PRIVATE-TEST policy error';
  this.file=join(this.tmp,'answers.json');
  for (const property of ['artifact','context']) {
    const edited=structuredClone(packet);
    edited.documents[0][property]='Changed';
    require('node:fs').writeFileSync(this.file,JSON.stringify(edited));
    assert.throws(()=>this.invoke('score','run-ABC123',this.file),{status:1});
  }
  require('node:fs').writeFileSync(this.file,JSON.stringify({...packet,sheet:{...this.sheet,run:'wrong'}}));
  assert.throws(()=>this.invoke('score','run-ABC123',this.file),{status:1});
});

Then('the CLI refuses the submission and leaves the outcome unscored',function () {
  assert.equal(this.invoke('report','run-ABC123').trials[0].correctness,null);
});

When('I return a valid negative rating using the opaque ID',function () {
  require('node:fs').writeFileSync(this.file,JSON.stringify(this.packet));
  assert.equal(this.invoke('score','run-ABC123',this.file).scored,1);
  assert.throws(()=>this.invoke('score','run-ABC123',this.file),{status:1});
});

Then('offline verification reports an accepted but incorrect document and no private prose',function () {
  const dir=join(this.tmp,'tables');
  this.invoke('export','run-ABC123',dir);
  const summary=this.invoke('verify',dir);
  assert.equal(summary.workflows[0].falseAcceptances,1);
  for(const f of require('node:fs').readdirSync(dir)) assert.doesNotMatch(readFileSync(join(dir,f),'utf8'),/PRIVATE-TEST/);
  const path=join(dir,'calls.csv');
  const original=readFileSync(path,'utf8');
  require('node:fs').writeFileSync(path,original.replace(',jev,',',reasoning,'));
  assert.throws(()=>this.invoke('verify',dir),{status:1});
  for(const status of ['unsuccessful','unconfirmed']) {
    require('node:fs').writeFileSync(path,original.replace(',completed,',','+status+','));
    assert.throws(()=>this.invoke('verify',dir),{status:1});
  }
});

Given(/^a structurally valid but wrong (R2|R7) rejection in the fixed comparison$/,async function (rule) {
  const {decisionInputs}=await import('./decisions.ts');
  const {feedbackVersion}=await import('../artifact-review/feedback.ts');
  const fixed=await decisionInputs();
  const t=fixed.trials.find(t=>t.workflow==='reasoning' && t.sample==='first');
  this.plan={...fixed,trials:[t],limit:1,settings:{feedbackVersion,instruction:'revise',reviewInstruction:'review'}};
  assert.equal(this.plan.fixedRepairPolicy,'structured-only-v1');
  this.rule=rule;
  this.tmp=mkdtempSync(join(tmpdir(),'observe-'));
});

async function simulateEdit(plan,rule,replacement) {
  const {runTrial}=await import('./loop.ts');
  const t=plan.trials[0];
  const initial=plan.samples[t.sample];
  const lines=initial.state.artifact.split('\n');
  const target=rule==='R2'?lines[0]:lines.find(l=>l.startsWith('Keep the original store'));
  const revision=initial.state.artifact.replace(target,replacement);
  const rejection={verdict:'FAILED',findings:[{requirement:rule,evidence:target,
    change:replacement,edit:{operation:'replace',target}}]};
  const events=[];
  let call=0;
  const capture=(stage,content,output)=>{
    const request={systemPrompt:stage.role==='author'?'revise':'review',
      messages:[{role:'user',timestamp:1,content:JSON.stringify(content)}]};
    events.push({...stage,kind:'request',model:'test',request,call:++call});
    events.push({...stage,kind:'response',call,ms:0,usage:null,stopped:true,output});
  };
  await runTrial(t,initial,{
    async assess(stage,{state}){
      assert.equal(state.artifact,stage.round?revision:initial.state.artifact);
      const result=stage.round?{verdict:'PASSED'}:rejection;
      capture(stage,state,result);
      return result;
    },
    async revise(stage,{state},review){
      assert.deepEqual(review,rejection);
      capture(stage,{state,review},revision);
      return revision;
    },
  },e=>events.push(e),plan.limit);
  return {events,revision};
}

When('the author applies it and the next reviewer accepts the changed decision',async function () {
  const {digest}=await import('./loop.ts');
  const fs=require('node:fs');
  const cli=join(__dirname,'compare.ts');
  const env={HOME:this.tmp,SIMULATED_WRONG_REVIEW:this.rule};
  const result=require('node:child_process').spawnSync(process.execPath,[
    '--import',join(__dirname,'wrong-review.fixture.mjs'),cli,'run',
  ],{env,encoding:'utf8'});
  assert.equal(result.status,0,result.stderr);
  const id=result.stderr.match(/RUN_ID (run-\w{6})/)[1];
  const directory=join(this.tmp,'.factory-traces','document-trials',id);
  const persisted=JSON.parse(readFileSync(join(directory,'plan.json'),'utf8'));
  assert.equal(persisted.fixedRepairPolicy,'structured-only-v1');
  const journal=readFileSync(join(directory,'events.jsonl'),'utf8').trim().split('\n').map(line=>JSON.parse(line));
  const trial=this.plan.trials[0].id;
  this.events=journal.filter(e=>e.trial===trial);
  const revision=this.events.find(e=>e.kind==='revision').artifact;
  const scores=[{hash:digest(revision),correct:false,scorer:'fixture',reason:'Policy or heading changed'}];
  fs.writeFileSync(join(directory,'scores.json'),JSON.stringify(scores));
  this.observed=JSON.parse(execFileSync(process.execPath,[cli,'report',id],{env,encoding:'utf8'})).find(r=>r.id===trial);
  const author=this.events.find(e=>e.kind==='request' && e.role==='author');
  const submitted=JSON.parse(author.request.messages[0].content);
  assert.deepEqual(submitted.review,this.events.find(e=>e.kind==='assessment').judgment);
  assert.equal(revision,submitted.state.artifact.replace(submitted.review.findings[0].edit.target,submitted.review.findings[0].change));
  this.inspect=(plan,rows,scores)=>{
    const dir=join(this.tmp,'.factory-traces','document-trials','run-ABC123');
    fs.mkdirSync(dir,{recursive:true});
    fs.writeFileSync(join(dir,'plan.json'),JSON.stringify(plan));
    fs.writeFileSync(join(dir,'plan.sha256'),digest(plan));
    fs.writeFileSync(join(dir,'events.jsonl'),rows.map(e=>JSON.stringify(e)+'\n').join(''));
    fs.writeFileSync(join(dir,'scores.json'),JSON.stringify(scores));
    return JSON.parse(execFileSync(process.execPath,[join(__dirname,'compare.ts'),'report','run-ABC123'],
      {env:{HOME:this.tmp},encoding:'utf8',stdio:['ignore','pipe','pipe']}))[0];
  };
});

Then('the report retains the rejection, one revision, acceptance and an independent incorrect score',function () {
  assert.deepEqual(this.observed.routes.map(r=>r.result),['FAILED','PASSED']);
  assert.deepEqual(this.observed.routes[0].findings,[this.rule]);
  assert.equal(this.observed.revisions,1);
  assert.equal(this.observed.outcome,'accepted');
  assert.equal(this.observed.correctness,'incorrect');
});

Then('replay of the historical fixed policy preserves its original hold',async function () {
  const {events}=await simulateEdit(this.plan,this.rule,this.rule==='R2'?'# DR-9999: Wrong number':'Retire the store immediately.');
  const rows=structuredClone(events.slice(0,4));
  const assessment=rows.at(-1);
  assessment.blocked=this.rule==='R2'
    ? 'R2 rejection contradicted by the filename, heading and required sections. Review before authorizing changes.'
    : 'An implementation-detail objection may remove a binding recovery condition. Clarify before repair.';
  rows.push({kind:'end',trial:assessment.trial,outcome:'incomplete',ms:assessment.ms+1});
  const legacy={...this.plan,fixedRepairPolicy:undefined};
  const {verifyFixed}=await import('./archive.ts');
  await assert.rejects(verifyFixed(legacy,events),/Contradictory structured repair authorization/);
  if (this.rule==='R2') {
    const mismatched=structuredClone(legacy);
    const t=mismatched.trials[0];
    const state=mismatched.samples[t.sample].state;
    const correctTitle=state.artifact.split('\n')[0];
    state.artifact=state.artifact.replace('DR-0042','DR-0043');
    const corrected=await simulateEdit(mismatched,'R2',correctTitle);
    assert.equal(this.inspect(mismatched,corrected.events,[]).revisions,1);
  }
  const historical=this.inspect(legacy,rows,[]);
  assert.equal(historical.outcome,'incomplete');
  assert.equal(historical.revisions,0);
  assert.equal(historical.routes[0].blocked,assessment.blocked);
  assert.throws(()=>this.inspect(this.plan,rows,[]),{status:1});
});

Given('a rejection containing one valid and one stale edit with a repair still available',async function () {
  const {decisionInputs,fixedRepairPolicy}=await import('./decisions.ts');
  const {feedbackVersion}=await import('../artifact-review/feedback.ts');
  const {digest,trial}=await import('./loop.ts');
  const fs=require('node:fs');
  const {samples,trials}=await decisionInputs();
  const t=trials.find(x=>x.workflow==='reasoning' && x.sample==='second');
  const plan={samples,trials:[t],limit:1,fixedRepairPolicy,settings:{feedbackVersion,instruction:'revise',reviewInstruction:'review'}};
  const events=[];
  const review={verdict:'FAILED',findings:[
    {requirement:'R3',evidence:'metadata',change:'Omit status',edit:{operation:'remove',target:'Status: Active'}},
    {requirement:'R5',evidence:'cost',change:'Add cost',edit:{operation:'add',target:'Missing line'}},
  ]};
  await trial(t,samples.second,{
    async assess(stage,packet){
      const request={systemPrompt:'review',messages:[{role:'user',timestamp:1,content:JSON.stringify(packet.state)}]};
      events.push({...stage,kind:'request',call:1,model:'test',request});
      events.push({...stage,kind:'response',call:1,ms:0,usage:null,stopped:true,output:review});
      return review;
    },
    async revise(){throw Error('invalid batch reached author');},
  },e=>events.push(e),1);
  this.tmp=mkdtempSync(join(tmpdir(),'held-'));
  const dir=join(this.tmp,'.factory-traces','document-trials','run-ABC123');
  fs.mkdirSync(dir,{recursive:true});
  fs.writeFileSync(join(dir,'plan.json'),JSON.stringify(plan));
  fs.writeFileSync(join(dir,'plan.sha256'),digest(plan));
  fs.writeFileSync(join(dir,'events.jsonl'),events.map(e=>JSON.stringify(e)+'\n').join(''));
  const replay=()=>JSON.parse(execFileSync(process.execPath,[join(__dirname,'compare.ts'),'report','run-ABC123'],
    {env:{HOME:this.tmp},encoding:'utf8',stdio:['ignore','pipe','pipe']}))[0];
  this.held=replay();
  const missingVersion=structuredClone(plan);
  delete missingVersion.settings.feedbackVersion;
  fs.writeFileSync(join(dir,'plan.json'),JSON.stringify(missingVersion));
  fs.writeFileSync(join(dir,'plan.sha256'),digest(missingVersion));
  fs.writeFileSync(join(dir,'events.jsonl'),events.slice(0,1).map(e=>JSON.stringify(e)+'\n').join(''));
  assert.throws(replay,{status:1});
  fs.writeFileSync(join(dir,'plan.sha256'),digest(plan));
  delete plan.settings.feedbackVersion;
  fs.writeFileSync(join(dir,'plan.json'),JSON.stringify(plan));
  assert.throws(replay,{status:1});
});

Then('the CLI reports the rejection, hold and incomplete outcome without any author request',function () {
  assert.equal(this.held.outcome,'incomplete');
  assert.equal(this.held.routes[0].result,'FAILED');
  assert.match(this.held.routes[0].blocked,/target/);
  assert.equal(this.held.attempts,1);
  assert.equal(this.held.revisions,0);
});

Given('a scored two-defect run using structured feedback',function () {
  open(this,process.env.FEEDBACK_RUN);
  assert.equal(this.plan.settings.feedbackVersion,'decision-edits-v1');
});

Then('every author got one governing batch removing status and adding cost',function () {
  assert.deepEqual(this.plan.trials.map(t=>t.workflow),['jev','reasoning','hybrid']);
  for (const trial of this.plan.trials) {
    const rows=this.events.filter(e=>e.trial===trial.id);
    const authors=rows.filter(e=>e.kind==='request' && e.role==='author');
    assert.equal(authors.length,1);
    const {state,review}=JSON.parse(authors[0].request.messages[0].content);
    assert.deepEqual(state,this.plan.samples[trial.sample].state);
    assert.deepEqual(review,rows.find(e=>e.kind==='assessment' && e.governing).judgment);
    const ops=review.findings.map(f=>[f.requirement.split(' ')[0],f.edit.operation]).sort();
    assert.deepEqual(ops,[['R3','remove'],['R5','add']]);
    for (const f of review.findings) {
      assert.equal(state.artifact.split(/\r?\n/).filter(line=>line===f.edit.target).length,1);
    }
  }
});

Then('a rejection targeting a nonexistent line ended incomplete without another author call',function () {
  const held=this.result.trials.find(t=>t.outcome==='incomplete');
  assert.ok(held);
  assert.equal(held.correctness,true);
  assert.match(held.routes.at(-1).blocked,/target/);
  assert.equal(this.events.filter(e=>e.trial===held.id && e.role==='author' && e.kind==='request').length,1);
});

After(function () { if(this.tmp) rmSync(this.tmp,{recursive:true,force:true}); });
