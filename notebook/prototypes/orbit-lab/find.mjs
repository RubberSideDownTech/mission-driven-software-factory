import { readFileSync } from "node:fs";
import { openGarden } from "./host.mjs";
import { discover } from "./search.mjs";

console.log(JSON.stringify(discover(openGarden(readFileSync("orbit.wasm")))));
