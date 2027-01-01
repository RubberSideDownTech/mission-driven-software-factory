# Can a replay show us the question we forgot to ask?

**Draft · Orbit Garden** is a small, original falling-piece puzzle. We're using it to explore whether a library can help a developer discover a consequential rule, not just implement one. This is a research prototype, not a proposed change to the factory's language or a general framework.

## Start here

A piece falls toward the center of a circular garden. Move it around the ring, turn it, or let it land. Fill all twelve spaces in a ring to clear it. The rings outside it move in one step. Grow three complete rings before the entry is blocked.

Now imagine a turn that would put one cell inside the central island. Should the piece stay put, or can it lift one step to finish the turn? Both behaviors make sense. A type checker can insist we handle an obstructed turn. It can't choose which behavior feels right.

![The same five commands under two rules. Hold keeps the arc on the inner ring. Lift turns it into a radial line.](turn.svg)

Try **Rule lab → Replay** in the [locally built page](#build-and-play). Pause at step four. Advance once. The disagreement appears in the position, not in the score. **My moves** tries both rules on the inputs from your own game, without changing it.

## What would earn a second example?

1. A small Blood library replays typed inputs and reports the first observable difference between two rules. Its API knows nothing about pieces, coordinates, clocks or graphics.
2. A separate game core decides movement, gravity, placement, clearing and completion. A fixed opening supply makes time and inputs reproducible. An adapter exposes a WebAssembly module. No game decisions in the UI.
3. A search finds a short example from a fresh game, without constructing a special board. Show both results for the **same** input history. Keep a neighboring case where both rules agree.
4. Challenge the result independently. Check an illegal use, a legal alternative, a plausible wrong rule and a second non-game type. Distinguish a portable binary from an independently regenerated implementation.

If replay needs game knowledge, or if we need to handcraft the disagreement, narrow the claim. Passing checks would demonstrate feasibility, not that discovery improved or that either rule was agreed by a player.

## Why this shape?

[Separate decisions from effects](../../entries/2026-12-18-decisions-actions-and-feedback.md), [try the wrong use](../../entries/2026-12-28-before-the-author-call.md#where-to-try-this-in-the-factory) and [change one fact](../../entries/2026-12-14-properties-and-counterexamples.md#ask-the-expert-where-the-rule-breaks). See also [fixed simulation steps](https://gafferongames.com/post/fix_your_timestep/) and [explorable explanations](https://worrydream.com/ExplorableExplanations/). The game is a way to make those ideas visible.

## Build and play

Use [Blood v0.0.28](https://github.com/anomalyco/blood/releases/tag/v0.0.28) with its matching standard store, Clang 18, wasm-ld 18 and Node 26. No fetched packages. Use a disposable offline environment without credentials, with a writable cache outside the checkout. Run from this directory. If needed, point `BLOOD_CC` and `BLOOD_WASM_LD` at those binaries. Stop on error.

```sh
export BLOOD_OFFLINE=1 BLOOD_CPU=generic
blood check
blood lint
blood test --engine vm
blood build lens --emit cdylib --target wasm32-unknown-unknown -o orbit.wasm
node find.mjs
node verify.mjs
node pack.mjs
node smoke.mjs
```

Open the generated `play.html` in a modern browser. No server, sign-in or network needed. The template `garden.html` is not a build. Use **Show a ring clearing** for a guided replay. To play, press the on-screen controls, or use left/right to orbit, up to turn, down to step and space to land. **Start** adds a beat every second. P pauses or resumes the clock. Each replay starts with the same supply; there is no hidden wall clock in the model. Opening the lab pauses a running game.

The [search](search.mjs) tries ordered input histories by increasing length up to five, starting with the empty history and stopping at the first disagreement. It doesn't prove uniqueness or compare every possible game. Independent of the search, the [tests](port/entry_tests.blood) already name the example we expected. This checks whether the search can recover it, not whether an agent invented a new rule.

- [Library](trace/replay.blood) · Fold commands and find the first prefix where an observer distinguishes two transitions. Compare either the whole picture or a caller-selected observation. [Deposits](trace/replay_tests.blood) are a small second type, not a second full application.
- [Game](orbit/game.blood) · Five bands, twelve spokes. Enter at the top of the outer band. Four three-cell arcs lead a repeating supply of pairs, elbows and arcs. West/east move one spoke, turn rotates a quarter turn in local grid coordinates, tick steps inward or plants if obstructed, land plants immediately. Pause toggles rest. Terminal states ignore all commands.
- **Hold:** a turn that doesn't fit has no effect. **Lift:** only if the turn would enter the island, try one band out and turn there if clear. Existing pieces still block it. Both must permit an unobstructed turn.
- [Adapter](port/entry.blood) · `play_v1` accepts up to 1,024 commands (west, east, turn, tick, land, pause = 0…5). It writes two 71-byte pictures and returns the one-based length of the first differing prefix, or zero if none. The [host](host.mjs) checks the module surface and decodes both. The same commands may acquire different consequences once the games diverge.

## What to check

[Verification](verify.mjs) checks a winning and losing path, conservation of petals, valid positions, removal of complete rings and agreement between the first-difference result and comparing each frame. Run `bun verify.mjs` with Bun 1.4.5 to compare output digests with Node for the same build. The [smoke test](smoke.mjs) checks controls with a simulated DOM, not pixels. Build outputs are intentionally not tracked.

This prototype recomputes the selected prefix on every input. It's deliberately bounded. The view draws supplied positions and issues commands. It doesn't decide whether a turn or landing succeeds. Do not load arbitrary modules or treat the source patterns in the checks as a security boundary.

[What we learned](../../entries/2026-12-30-orbit-garden.md)
