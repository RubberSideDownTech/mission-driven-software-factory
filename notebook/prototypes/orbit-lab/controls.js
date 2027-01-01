const el = id => document.getElementById(id);
const controls = ["west", "east", "turn", "tick", "drop"];
const actionNames = ["Left", "Right", "Turn", "Step", "Land", "Pause / resume"];
const moves = [];
const solved = __WITNESS__;
const gardenId = "__HASH__";
const demo = [4,1,1,1,4,0,0,0,4,1,1,1,1,1,1,4];
let play, timer = 0, animation = 0, selected = solved.tape, failed = false;

function stopTimer() {
    clearInterval(timer);
    timer = 0;
}
function stopAnimation() {
    clearInterval(animation);
    animation = 0;
    el("replay").textContent = "Replay";
}
function fault() {
    failed = true;
    stopTimer(); stopAnimation();
    el("engine").textContent = "Module failed. Reload to try again.";
    for (const c of document.querySelectorAll("button, select, input")) c.disabled = true;
    for (const c of document.querySelectorAll("canvas")) c.hidden = true;
    el("status").textContent = "No game result";
}
function safe(fn) {
    return (...args) => {
        if (failed) return;
        try { fn(...args); } catch { fault(); }
    };
}
function chosen() { return play(moves)[el("rule").value]; }
function render() {
    const state = chosen();
    const terminal = state.mode > 2 || moves.length === 1024;
    if (terminal || state.mode === 2) stopTimer();
    const message = state.mode === 3 ? "Garden in bloom!" : state.mode === 4 ? "Entry blocked" :
        terminal ? "Tape full" : state.mode === 2 ? "Paused" : "";
    el("message").hidden = !message;
    el("message").textContent = message;
    el("status").textContent = (message || (timer ? "Running" : "Manual")) + " · " + moves.length + " inputs";
    draw(el("board"), state);
    el("score").textContent = state.rings + " / 3";
    el("next").innerHTML = terminal ? "—" : previewIcon(state.next) + names[state.next];
    document.querySelectorAll(".pip").forEach((p,i)=>p.classList.toggle("on",i<state.rings));
    el("rule").disabled = !!moves.length;
    el("go").textContent = terminal ? "Play again" : state.mode === 2 ? "Resume" : timer ? "Pause" : "Start";
    el("hint").textContent = terminal ? "Compare the same inputs in the lab, or try a new garden." :
        state.mode === 2 ? "Paused. Your next piece and position are saved in this replay." :
        timer ? "A beat every second. Land now or steer before the next beat." :
        "Start the clock or play one move at a time.";
    for (const id of controls) el(id).disabled = terminal || state.mode !== 1;
    el("watch").textContent = moves.length ? "Watch a separate example →" : "Show a ring clearing →";
}
function act(code) {
    if (moves.length >= 1024 || el("player").hidden) return;
    if (chosen().mode !== 1) return;
    moves.push(code);
    render();
}
function reset() {
    stopTimer();
    moves.length = 0;
    render();
}
function runClock() {
    const mode = chosen().mode;
    if (mode > 2 || moves.length >= 1024) { reset(); return; }
    if (timer) {
        moves.push(5);
    } else {
        if (mode === 2) moves.push(5);
        timer = setInterval(safe(()=>act(3)),1000);
    }
    render();
}
function suspend() {
    if (timer) { moves.push(5); render(); }
    stopAnimation();
}
function labFrame() {
    const n = Number(el("scrub").value);
    const tape = selected.slice(0,n);
    const frame = play(tape);
    draw(el("hold"),frame.hold); draw(el("lift"),frame.lift);
    el("at").textContent = "Step " + n + " / " + selected.length;
    el("caption").textContent = (n>9 ? "…  " : "") +
        (tape.slice(-9).map(i=>actionNames[i]).join("  ·  ") || "Fresh garden");
    el("count").textContent = selected === solved.tape ? solved.count.toLocaleString("en-US") + " histories tried" :
        selected === demo ? "Ring example" : "Your inputs";
    el("conclusion").textContent = frame.first ?
        "First difference: input " + frame.first + " · " + actionNames[selected[frame.first-1]] +
        ". Hold refused the turn; Lift found room." :
        selected === demo && frame.hold.rings ? "Both rules cleared a ring. The turn question didn't matter here." :
        "Same result so far · " + frame.hold.rings + " rings cleared.";
    el("status").textContent = "Replay only · no changes to your game";
    el("back").disabled = n === 0;
    el("forward").disabled = n === selected.length;
}
function moveTo(n) {
    el("scrub").value = String(Math.max(0, Math.min(n, selected.length)));
    labFrame();
}
function animate() {
    if (animation) { stopAnimation(); return; }
    if (+el("scrub").value >= selected.length) moveTo(0);
    el("replay").textContent = "Stop";
    animation = setInterval(safe(()=>{
        moveTo(+el("scrub").value+1);
        if (+el("scrub").value === selected.length) stopAnimation();
    }), selected === demo ? 320 : selected.length > 30 ? 140 : 680);
}
function lab(tape) {
    suspend();
    selected = tape;
    el("lab").hidden = false;
    el("player").hidden = true;
    el("toLab").setAttribute("aria-pressed","true");
    el("toGame").setAttribute("aria-pressed","false");
    el("example").setAttribute("aria-pressed",String(tape===solved.tape));
    el("mine").setAttribute("aria-pressed",String(tape===moves));
    el("mine").disabled = !moves.length;
    el("scrub").max = String(tape.length);
    moveTo(tape.length);
}
function game() {
    stopAnimation();
    el("lab").hidden = true;
    el("player").hidden = false;
    el("toLab").setAttribute("aria-pressed","false");
    el("toGame").setAttribute("aria-pressed","true");
    render();
}
safe(()=>{
    play = openGarden(Uint8Array.from(atob("__BINARY__"),char=>char.charCodeAt(0)));
    if (play(solved.tape).first !== solved.first || play(demo).hold.rings !== 1) throw Error("Control failed");
    el("engine").textContent = "Blood → Wasm · " + gardenId.slice(0,8);
    controls.forEach((id,i)=>{ el(id).onclick = safe(()=>act(i)); });
    el("rule").onchange = safe(render);
    el("go").onclick = safe(runClock);
    el("reset").onclick = safe(reset);
    el("toGame").onclick = safe(game);
    for (const id of ["compare","toLab","example"]) el(id).onclick = safe(()=>lab(solved.tape));
    el("mine").onclick = safe(()=>lab(moves));
    el("watch").onclick = safe(()=>{ lab(demo); animate(); });
    el("scrub").oninput = safe(()=>{ stopAnimation(); labFrame(); });
    el("back").onclick = safe(()=>{ stopAnimation(); moveTo(+el("scrub").value-1); });
    el("forward").onclick = safe(()=>{ stopAnimation(); moveTo(+el("scrub").value+1); });
    el("replay").onclick = safe(animate);
    document.addEventListener("keydown", safe(e=>{
        if (el("player").hidden || e.altKey || e.ctrlKey || e.metaKey || e.target.tagName === "SELECT") return;
        const code = ["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","Space","KeyP"].indexOf(e.code);
        if (code < 0) return;
        e.preventDefault();
        if (e.repeat && code >= 4) return;
        if (code === 5) runClock(); else act(code);
    }));
    document.addEventListener("visibilitychange",safe(()=>{ if (document.hidden) suspend(); }));
    render();
})();
