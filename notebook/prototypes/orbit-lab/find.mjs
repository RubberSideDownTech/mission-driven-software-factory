import { readFileSync } from "node:fs";
import { openGarden } from "./host.mjs";

const play = openGarden(readFileSync("orbit.wasm"));
const actions = ["west", "east", "turn", "tick", "land", "pause"];
let count = 0;
let level = [[]];
for (let depth = 0; depth <= 5; depth++) {
    for (const tape of level) {
        count++;
        const { first, hold, lift } = play(tape);
        if (first) {
            if (first !== depth) throw Error("Missed an earlier disagreement");
            console.log(JSON.stringify({ count, first, tape, steps: tape.map(i => actions[i]),
                hold: hold.falling, lift: lift.falling }));
            process.exit(0);
        }
    }
    if (depth < 5) level = level.flatMap(t => actions.map((_, i) => [...t, i]));
}
throw Error("No visible difference through five inputs");
