import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { openGarden } from "./host.mjs";
import { discover } from "./search.mjs";

const read = file => readFileSync(file, "utf8");
const bytes = readFileSync("orbit.wasm");
const witness = discover(openGarden(bytes));
const html = read("garden.html")
    .replace("/*HOST*/", () => read("host.mjs").replace("export function", "function"))
    .replace("/*APP*/", () => read("draw.js") + "\n" + read("controls.js"))
    .replace("__WITNESS__", () => JSON.stringify(witness))
    .replace("__HASH__", createHash("sha256").update(bytes).digest("hex"))
    .replace("__BINARY__", bytes.toString("base64"));
writeFileSync("play.html", html);
