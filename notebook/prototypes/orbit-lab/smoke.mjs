import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
import vm from "node:vm";
const page = readFileSync("play.html","utf8");
const source = page.split("<script>")[1].split("</script>")[0];
const fake = new Proxy({},{get:(_,k)=>()=>{}});
const nodes=Object.fromEntries(Array.from(page.matchAll(/id="([^"]+)"/g),([,id])=>[id,{
    id,value:"",hidden:id==="lab",disabled:false,width:800,height:800,setAttribute(k,v){this[k]=v},
    getContext(){return fake},classList:{toggle(){}}
}]));
nodes.rule.value="hold";
const events={},clocks=new Map();
let counter=0;
const env={document:{getElementById:id=>nodes[id],querySelectorAll:()=>[],
    addEventListener:(k,v)=>events[k]=v},setInterval:fn=>{clocks.set(++counter,fn);return counter},
    clearInterval:id=>clocks.delete(id),atob};
vm.runInNewContext(source,env);
const click=id=>nodes[id].onclick();
const run=()=>[...clocks.values()].forEach(f=>f());
assert.match(nodes.engine.textContent,/Blood/);
assert.equal(nodes.score.textContent,"0 / 3");
click("go");run();run();run();run();click("turn");click("compare");
assert.match(nodes.conclusion.textContent,/input 5/);
assert.equal(clocks.size,0);
click("mine");assert.match(nodes.conclusion.textContent,/input 5/);
click("example");click("back");assert.match(nodes.conclusion.textContent,/Same result/);
click("forward");assert.match(nodes.conclusion.textContent,/input 5/);
click("replay");for(let i=0;i<5;i++)run();
assert.equal(clocks.size,0);
click("toGame");assert.equal(nodes.message.textContent,"Paused");
click("go");run();click("reset");assert.equal(clocks.size,0);
click("watch");for(let i=0;i<18;i++)run();
assert.match(nodes.conclusion.textContent,/cleared a ring/);
click("toGame");
for(let i=0;i<5;i++)click("drop");
assert.equal(nodes.message.textContent,"Entry blocked");
click("go");
nodes.rule.value="lift";nodes.rule.onchange();
const win=[4,1,1,1,4,0,0,0,4,1,1,1,1,1,1,4,4,0,3,2,2,4,1,1,1,4,0,0,0,0,4,0,0,0,0,0,3,2,2,4,1,1,1,1,1,2,4,3,2,2,2,4,0,0,0,4,1,1,4,1,1,1,1,4,1,1,1,1,1,1,2,4];
for(const code of win) events.keydown({code:["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","Space"][code],target:{tagName:"BODY"},preventDefault(){}});
assert.equal(nodes.message.textContent,"Garden in bloom!");
assert.equal(nodes.score.textContent,"3 / 3");
assert.equal(clocks.size,0);
console.log("simulated controls: begin, suspend, compare, inspect, resume, demo, lose, reset and keyboard win OK");
