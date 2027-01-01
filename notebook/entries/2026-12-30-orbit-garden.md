# Same score, different turn

30 December 2026 · In [Orbit Garden](../prototypes/orbit-lab/guide.md), pieces fall toward a circular island. I wanted to see whether a small replay library could show a difference between two plausible rules without knowing the rules itself. This is a local feasibility check on a synthetic game, not a player study.

**Four steps inward, then turn.** One rule keeps the arc against the island. The other lifts it one band and turns it into a radial line. Both scores are zero. Turn one step earlier and both rules allow the same move. The question would have disappeared if we'd only compared scores.

![Both results after the same five commands](../prototypes/orbit-lab/turn.svg)

## What was known beforehand?

We chose the disagreement, then wrote [both examples](../prototypes/orbit-lab/port/entry_tests.blood) before running the search. The search was meant to recover a contrast from ordinary play, not invent the alternative. The [replay functions](../prototypes/orbit-lab/trace/replay.blood) take an initial value, ordered inputs and transitions. The caller decides what counts as the same result. A small test with deposits has a different balance under two rules but no difference if we only observe whether the balance is positive. This checks a second type, not a second real application.

The search tried shorter tapes first and stopped on evaluation 6,220, including the empty tape. No shorter history separated the two pictures from this start with these six inputs. That's not a claim of uniqueness. It also doesn't show which turn a player wants. We kept the shorter legal neighbor, following the [wrong-use exercise](2026-12-28-before-the-author-call.md#where-to-try-this-in-the-factory).

## Where did the checks help?

- Blood rejected an attempt to pass a picture back as the garden. A type can prevent feeding a display snapshot into a state transition.
- A separate edit required a positive band number before permitting the lift. It type-checked but stopped the turn at band zero. One of six tests failed. Restore the rule and all six passed. To reproduce, add `candidate.band > 0 &&` before `crosses_island(candidate)` in the [turn decision](../prototypes/orbit-lab/orbit/game.blood). To try the type error, add `pub fn wrong(p: orbit.Picture) -> orbit.Garden { orbit.hold(p, .Land) }` in the adapter. Try the changes separately.
- Node and Bun produced matching picture and disagreement digests for 4,985 prefix checks, counting repeats. The [check](../prototypes/orbit-lab/verify.mjs) uses 100 generated 48-command tapes and three specific cases: a win found by preferring low, compact landings, a blocked entrance and the disputed turn. Ten of the 103 tapes exposed a difference. These inputs can include long paused or finished stretches. Don't interpret the count as how often people would encounter the choice.

## What next?

Follow the [build steps](../prototypes/orbit-lab/guide.md#build-and-play). We used Blood 0.0.28, Clang and LLD 18, Node 26 and Bun 1.4.5 on Linux arm64. Both hosts used the same import-free module (digest starts `d3042232`) and JavaScript adapter. A simulated DOM exercised controls. No independent game implementation or claim of player usability. The private December 30 Orbit Garden record retains source digests, diagnostics, module, commands and verification outputs.

The [earlier note on decisions and feedback](2026-12-18-decisions-actions-and-feedback.md) distinguished pure decisions from closing a loop. Our next useful test is to give someone the two positions without the proposed rule names. Can they describe which movement they want, or propose a third? If the distinction is invisible, first change what we show. Defer a general framework until a different domain needs more than folding and comparing ordered inputs.
