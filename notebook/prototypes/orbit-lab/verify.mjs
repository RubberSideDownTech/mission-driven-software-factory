import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { openGarden } from "./host.mjs";
import { discover } from "./search.mjs";

const read = name => readFileSync(name, "utf8");
// Small source tripwire, not a parser or a claim of purity.
for (const dir of ["trace", "orbit", "port"]) {
    const manifest = read(dir+"/package.blood");
    assert.match(manifest, /caps: \[\]/);
    if (dir !== "port") assert.doesNotMatch(manifest, /ffi|deps/);
    for (const name of readdirSync(dir).filter(f=>f.endsWith(".blood"))) {
        const text = read(dir+"/"+name);
        assert.doesNotMatch(text,/\b(std|needs|provide|extern|dbg|Unsafe)\b/);
        if (dir === "trace") assert.doesNotMatch(text,/\b(orbit|lens|Garden|Piece)\b/);
        if (dir === "orbit") assert.doesNotMatch(text,/\b(journey|lens)\b|@export/);
    }
}
const bytes = readFileSync("orbit.wasm");
const play = openGarden(bytes);
const found = discover(play);
assert.equal(found.first,5);
assert.deepEqual(found.tape,[3,3,3,3,2]);
assert.deepEqual(found.hold,[0,1,11]);
assert.deepEqual(found.lift,[12,0,24]);
assert.deepEqual(play([3,3,3,2]).hold.falling,[12,0,24]);
assert.equal(play([3,3,3,2]).first,0);
assert.equal(play([3,3,3,3,2,4,4]).first,5);
assert.deepEqual(play([5,0,3,4,2,5]),play([]));
assert.deepEqual(play(Array(12).fill(0)),play([]));
assert.deepEqual(play(Array(1024).fill(5)),play([]));
for (const bad of [[-1],[6],[256],[null],[NaN],["3"],[2.5],Array(1025).fill(2)])
    assert.throws(()=>play(bad),/Invalid/);
const api = new WebAssembly.Instance(new WebAssembly.Module(bytes),{}).exports;
api.__wasm_call_ctors();
const input = api.blood_alloc(1025,16), out = api.blood_alloc(142,16);
new Uint8Array(api.memory.buffer)[input] = 255;
assert.equal(api.play_v1(input,1,out,142),-2);
assert.equal(api.play_v1(input,1025,out,142),-1);
assert.equal(api.play_v1(input,1,out,141),-1);

// A concrete winning path, found by ranking candidate landings, not by
// starting from an artificial board. Keep the moves, not a search seed alone.
const win = [4,1,1,1,4,0,0,0,4,1,1,1,1,1,1,4,4,0,3,2,2,4,1,1,1,4,0,0,0,0,4,0,0,0,0,0,3,2,2,4,1,1,1,1,1,2,4,3,2,2,2,4,0,0,0,4,1,1,4,1,1,1,1,4,1,1,1,1,1,1,2,4];
const loss = [4,4,4,4,4];
for (const rule of ["hold","lift"]) {
    const last = play(win)[rule];
    assert.equal(last.mode,3);
    assert.equal(last.rings,3);
    assert.equal(last.placed,15);
    assert.equal(play(loss)[rule].mode,4);
    for (const stop of [win,loss])
        assert.deepEqual(play(stop.concat([5,3,4,0,1,2]))[rule],play(stop)[rule]);
}

function check(view) {
    const occupied = view.planted.filter(Boolean).length;
    let petals = 0;
    for(let n=0;n<view.placed;n++) petals += n>=4 && [0,3].includes((n-4)%5) ? 2 : 3;
    assert.equal(occupied + view.rings*12,petals,"area lost on placement or clear");
    for(let i=0;i<60;i+=12) assert(view.planted.slice(i,i+12).includes(0));
    for(const indices of [view.falling,view.landing]) {
        assert.equal(new Set(indices).size,indices.length);
        assert.equal(indices.length,view.mode>2 ? 0 : view.color===2 ? 2 : 3);
        for(const n of indices) assert(n>=0 && n<60 && !view.planted[n]);
    }
    if(view.landing.length)
        assert(view.landing.some(n=>n<12 || view.planted[n-12]>0),"landing floats");
}

let seed=31;
const digest=createHash("sha256");
let prefixes=0, disagreements=0;
function inspect(tape) {
    let first = 0;
    for(let n=0;n<=tape.length;n++){
        const result = play(tape.slice(0,n));
        check(result.hold);
        check(result.lift);
        if(!first && JSON.stringify(result.hold)!==JSON.stringify(result.lift)) first=n;
        assert.equal(result.first,first);
        digest.update(JSON.stringify(result));
        prefixes++;
    }
    if(first) disagreements++;
}
inspect(win);
inspect(loss);
inspect(found.tape);
for(let i=0;i<100;i++){
    const moves = Array.from({length:48},()=>{
        seed=(Math.imul(seed,1664525)+1013904223)>>>0;
        return [0,1,2,3,3,3,4,5,2,3][(seed>>>16)%10];
    });
    inspect(moves);
}
console.log(JSON.stringify({module:createHash("sha256").update(bytes).digest("hex"),
    found,prefixes,disagreements,outputs:digest.digest("hex")}));
