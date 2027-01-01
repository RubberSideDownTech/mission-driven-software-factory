// Single ABI for the browser and headless replay. The pointers are private to
// this instance. Never supply an arbitrary Wasm URL or an external game state.
export function openGarden(bytes) {
    const mod = new WebAssembly.Module(bytes);
    if (WebAssembly.Module.imports(mod).length) throw Error("Unexpected dependency");
    const surface = WebAssembly.Module.exports(mod).map(x => x.kind + ":" + x.name).sort();
    const known = ["memory:memory","function:__wasm_call_ctors","function:__blood_last_trap_ptr",
        "function:blood_alloc","function:blood_free","function:play_v1"].sort();
    if (surface.join() !== known.join()) throw Error("Unexpected interface");
    const api = new WebAssembly.Instance(mod, {}).exports;
    api.__wasm_call_ctors();
    const tape = api.blood_alloc(1024, 16) >>> 0;
    const output = api.blood_alloc(142, 16) >>> 0;
    if (!tape || !output || api.play_v1.length !== 4) throw Error("Garden unavailable");
    let failed = false;
    return function play(moves) {
        if (failed) throw Error("Discard trapped instance");
        if (!Array.isArray(moves) || moves.length > 1024) throw Error("Invalid replay");
        for (const n of moves)
            if (!Number.isInteger(n) || n < 0 || n > 5) throw Error("Invalid command");
        try {
            new Uint8Array(api.memory.buffer, tape, moves.length).set(moves);
            const first = api.play_v1(tape, moves.length, output, 142);
            if (first < 0 || first > moves.length) throw Error("Rejected replay");
            const raw = new Uint8Array(api.memory.buffer, output, 142);
            return { first, hold: unpack(raw.slice(0,71)), lift: unpack(raw.slice(71)) };
        } catch (e) {
            failed = true;
            throw e;
        }
    };
}

function unpack(bytes) {
    return {
        planted: Array.from(bytes.slice(0,60)),
        falling: Array.from(bytes.slice(60,63)).filter(n => n !== 60),
        landing: Array.from(bytes.slice(63,66)).filter(n => n !== 60),
        color: bytes[66], next: bytes[67], mode: bytes[68],
        rings: bytes[69], placed: bytes[70]
    };
}
