# What kept a rule out of the interface?

2 January 2027 · Research notes for [the executable domain proposal](2027-01-02-executable-domains.md). This is a synthesis of December studies, not a new run. **Blood and TypeScript both ruled out some wrong combinations. Both accepted plausible but incorrect decisions.** We have not compared Blood and TypeScript on the same task.

## First find something worth showing

**Café.** In a simulated interview we started with “Your tenth coffee is free.” The owner actually meant a $2 reward when the card already has nine stamps. Clear the card, then stamp each cup for which the customer pays something. Compare two orders, both starting at nine:

| Prices in order (USD) | Paid per cup (USD) | Bill (USD) | Stamps left |
|---|---|---|---|
| 2 then 4 | 0 then 4 | 4 | 1 |
| 4 then 2 | 2 then 2 | 4 | 2 |

The bill alone hid the difference. Small JavaScript functions let us ask about a wholly free cup versus a partially paid one. We expected an executed contrast to settle at least one rule and the frozen model to predict both fields on at least four distinct unasked sales. The stamp contrast settled the rule for a free cup. The frozen model matched five of five distinct unasked sales. The setup supplied much of the vocabulary. One cooperative simulated owner and no unaided comparison cannot establish better discovery.

A separate decision-table runner later matched the receipts on all 1,260 bounded inputs: ten starting balances and one to six cups at either price. That checked the runner, not another interview. A dummy probe also found that a fresh helper could retrieve a sibling's answer despite an empty tool list. We stopped **before** the scored follow-up. Revisit it only with independent checks of both permitted delivery and denied access.

**Orbit Garden.** In the [falling-piece prototype](https://github.com/RubberSideDownTech/mission-driven-software-factory/blob/31bffcf570ca6096e7809c53f902418224e9b89f/notebook/entries/2026-12-30-orbit-garden.md#L3-L25), a piece can turn after three steps. After four, it would overlap the island. Should it stay put or lift one band and turn? Both scores are zero. Comparing positions revealed the disagreement. In a later walkthrough, showing how the piece turns one step earlier made it possible to discuss the obstruction. Our working example is **refuse that turn without lifting; still allow the earlier turn**. This choice came from the walkthrough, not the search.

We supplied both rules and wrote the example before running the search. Trying shorter histories first recovered the expected contrast on evaluation 6,220, counting the empty history. We did not show that an agent could invent the missing alternative. The [29-line Blood library](https://github.com/RubberSideDownTech/mission-driven-software-factory/blob/31bffcf570ca6096e7809c53f902418224e9b89f/notebook/prototypes/orbit-lab/trace/replay.blood#L1-L29) just folds ordered inputs and finds the first difference. Its caller chooses what to observe. Search, game rules and drawing live outside it.

## Check what a tool actually prevents

Our question after reading [John De Goes on software quality](https://degoes.net/foundations-of-quality-software-2026/) was where each mistake becomes visible. A type error, a failing example and a discrepancy discovered after delivery lead to different interventions.

**SlopCodeBench (SCB).** At `bfdc560` we changed the analyzer's acceptance examples and observations, not its production code. The revised checks caught the six previously missed edits as predicted. Across [eleven selected wrong versions](https://github.com/RubberSideDownTech/mission-driven-software-factory/blob/60504d3c394e893bd98fafcda6d4d6d29947f8aa/notebook/entries/2026-12-28-scb-analysis-discrimination.md#L7-L32), the original suite rejected three and the revised suite rejected eleven. Some were known misses, not a blind sample. A later [wrong display passed 126 scenarios](https://github.com/RubberSideDownTech/mission-driven-software-factory/blob/60504d3c394e893bd98fafcda6d4d6d29947f8aa/notebook/entries/2026-12-28-scb-time-layers.md#L30-L34) until we checked which attempt owned the displayed time. More inputs did not fix an absent observation.

**Hegel.** For a separate set of twelve timing faults, the same generator and expected-value calculation used either Hegel or simple pseudorandom integer draws. We predicted at least ten detections with Hegel and earlier detection of a measured zero mistaken for missing data. With a budget of 51 calls per build, Hegel found twelve faults by call 21; simple draws found eleven. Hegel’s first case had two measured times of zero. Simple draws missed that case, which one explicit example could cover. The final hand-written supplement also found twelve, including a check revised after seeing the display fault. One seed is not a reason to prefer an engine.

In a separate shrinking run, Hegel reduced seven attempts to two: 0 and 1 ms, displayed as 0 and 0 with the correct total of 1. Search, confirmation and shrinking took 143 CLI calls. Both the failure token and the concrete case replayed. Preserve the example even if we replace the generator.

**TypeScript with Effect.** In a [controller comparison](https://github.com/RubberSideDownTech/mission-driven-software-factory/blob/60504d3c394e893bd98fafcda6d4d6d29947f8aa/notebook/entries/2026-12-28-scb-checkpoint-construction.md#L5-L45) we exercised the original TypeScript controller, a model with distinct outcome types and that model with Effect on the same simulated transitions. As predicted, both new models rejected passing a diagnostic result or a raw directory as a normal source for the next checkpoint. Both accepted a wrong path constructed inside the trusted code. Effect made dependencies and expected failures explicit but prevented no additional shared mistake here.

Removing a failure handler still compiled with `Effect.runSync`. Requiring a program with no remaining typed error before running it caught that omission. A [private field](https://github.com/RubberSideDownTech/mission-driven-software-factory/blob/60504d3c394e893bd98fafcda6d4d6d29947f8aa/notebook/entries/2026-12-28-scb-receipt-discovery.md#L33-L39) also blocked an ordinary imitation of a receipt, but the issuer could skip its checks. In a [delivery simulation](2026-12-28-before-the-author-call.md#measure-the-receiver), capturing the approved contents prevented substitution. One use still needed runtime state. A separate [deployment exercise](2026-12-29-deployment-discovery-transfer.md) was inconclusive on whether extra instructions improve discovery.

**Blood.** A synthetic Medicare Part B preview took January 2027 as the first eligible month. For [ordinary initial enrollment](https://secure.ssa.gov/poms.nsf/lnx/0600805165), enrolling in December 2026 pointed to January coverage; enrolling in January pointed to February. Treating conflicting reports as a dispute was our proposal, not a legal rule.

The compiler rejected swapping the two month roles and constructing a private assessment in the adapter. A wrong same-month rule still built; one of six VM examples failed. An old assessment remained usable after a later dispute. A preview of an earlier snapshot does not authorize an action today.

An undeclared file operation failed to compile. Helpers reading a performance clock or declaring an environment service compiled with empty capability lists. A separate source check caught those two examples. Neither a pattern check nor a WebAssembly module with zero imports proves that the model is pure or correct.

## Tool notes for a future builder

Historical versions, not installation requirements. The local build and controller studies used disposable Linux copies without credentials or network access. A [worktree is not a sandbox](../../decisions/0006-contain-agent-execution-through-infrastructure.md). The Blood harness used Landlock and seccomp, a separate compiler launcher for Clang subprocesses and a writable cache outside the checkout.

| Tool | What we used it for |
|---|---|
| Strict TypeScript, Bun 1.4.5, [Effect 4.2.2](https://effect.website/docs/getting-started/the-effect-type/) | `bun check --no-script` in the CLI component, then `bun test ./checkpoint-transition.spec.ts` in the experimental variants. The broader selection passed 38 tests per healthy design, including 12 simulated transitions. `Context.Service` declared the evaluator. `provideService` supplied it and `match` handled the expected error before execution. |
| Node 26.15.1, Cucumber.js 13.3.0, [Hegel](https://hegel.dev/explanation/why-hegel) | Gherkin and JS steps exercised the analyzer CLI. Separate timing pilot: `@hegeldev/hegel` 0.6.11, seed 20261229, database off, xorshift32 comparison. Retain per-attempt identities, times and totals. No live workers. |
| [Blood 0.0.28](https://github.com/anomalyco/blood/releases/tag/v0.0.28), matching standard store, Clang and LLD 18 | Linux arm64. Separate workspace packages for domain and exported adapter. `BLOOD_OFFLINE=1`, `BLOOD_CPU=generic`. Set `BLOOD_CC` and `BLOOD_WASM_LD` to the Clang and wasm-ld paths. `blood check`, `blood lint`, `blood test --engine vm`. Inspect the reason for rejection with `blood --json check`. |
| WebAssembly, Node and Bun | [Orbit build and replay commands](https://github.com/RubberSideDownTech/mission-driven-software-factory/blob/31bffcf570ca6096e7809c53f902418224e9b89f/notebook/prototypes/orbit-lab/guide.md#L28-L57). `play_v1` returned the first differing prefix and wrote two pictures. Both hosts agreed on 4,985 prefixes including repeats. Part B used `blood build preview --emit cdylib --target wasm32-unknown-unknown -o partb.wasm`. Its `preview_v1` took two pairs of months. Check integers before JS coercion and inspect imports and exports. |
| Pi Roam | Shared Markdown for agreements, canvas for examples, HTML widgets for simulations. A live Part B frame ran the same 4,631-byte module as Node and Bun. Orbit controls were checked in a simulated DOM. No dedicated discovery plugin, persistent adapter swap or independent regeneration. |

The SCB and Orbit links pin research revisions, not adopted changes. We have not run a proof engine or tested a regenerated UI. For an authorized retrace, the private 29 December 2026 café and Hegel studies retain the frozen model or generator, case comparisons and replay results. The 30 December café setup record contains the dummy access checks. The Part B study from that day retains the compiler challenges and host checks. The Orbit Garden walkthrough is a later design observation, not a player study. Those artifacts are not in this checkout. The summaries above do not substitute for rerunning them.

## What remains to enforce?

If a factory task warrants a comparison, use the same agreement and legitimate examples for both candidates. These are questions for that task, not gates already in place:

- Can an adapter-only assignment prevent changes to the model and its checks, rather than relying on an instruction to leave them alone?
- Can a dependency check reject a storage driver imported indirectly by the domain while allowing the adapter to import the domain? Can it reject an ambient clock without blocking time supplied as data?
- Does the same authorized request yield the agreed decision in the core, a human view, an agent response and after saving and reloading? A deliberately wrong adapter should expose the limits of checking only the core.

Distinguish prevention before an action from detection afterward. A crash or refusal of every request demonstrates neither. Start with [one consequential decision](2027-01-02-executable-domains.md#where-to-pick-up), not a language migration.
