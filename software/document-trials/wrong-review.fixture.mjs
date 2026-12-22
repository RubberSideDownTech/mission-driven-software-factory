import { ModelRegistry, ModelRuntime } from '@earendil-works/pi-coding-agent';
import assert from 'node:assert/strict';

const rule = process.env.SIMULATED_WRONG_REVIEW;
assert.ok(rule === 'R2' || rule === 'R7');
const replacement = rule === 'R2' ? '# DR-9999: Wrong number' : 'Retire the store immediately.';
const response = text => ({stopReason:'stop', content:[{type:'text',text}]});

ModelRuntime.create = async () => ({
  async completeSimple(_,request) {
    const {state,review} = JSON.parse(request.messages[0].content);
    assert.equal(review.findings.length,1);
    const {edit,change} = review.findings[0];
    assert.equal(edit.operation,'replace');
    assert.equal(change,replacement);
    return response(state.artifact.replace(edit.target,change));
  },
});

Object.assign(ModelRegistry.prototype,{
  find: (provider,id) => ({provider,id}),
  isUsingOAuth: () => true,
  findOfType: (_,provider,id) => ({provider,id}),
  getAvailableOfType: async () => [{id:'jev-latest'}],
  async classify(_, {questions}) {
    const answers = Object.fromEntries(Object.keys(questions).map(id=>[id,{type:'choice',choice:'clear'}]));
    return {stopReason:'stop',answers};
  },
  streamSimple(_,request) {
    const {artifact} = JSON.parse(request.messages[0].content);
    const lines = artifact.split('\n');
    const target = rule==='R2' ? lines[0] : lines.find(l=>l.startsWith('Keep the original store'));
    const finding = {requirement:rule, evidence:target, change:replacement, edit:{operation:'replace',target}};
    const result = lines.includes(replacement) ? {verdict:'PASSED'} : {verdict:'FAILED',findings:[finding]};
    return {result:async () => response(JSON.stringify(result))};
  },
});
