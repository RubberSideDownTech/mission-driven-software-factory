# What must be true before search can say “no match”?

2026-12-28 · Follow-up to the [citation comparison](2026-12-28-notebook-evidence.md). Keep plain TypeScript for this plugin for now. Effect caught a missing recovery at compile time, but most of the protection came from specifying the evidence a search needs.

## The discovery question

Both branches point to the same commit. There are no excerpts. Did we search both notebooks, just one, or neither?

The two names can identify **one** notebook. [AC-2 and AC-4](../../stories/consult-notebook-first-0460366d-c506-4398-a3e3-bf8313f918d1.md#ac-4) require one read and both labels. A commit ID tells us which notebook to read. It doesn't tell us the read succeeded. Change one fact: remove the index. Still no excerpts, but now the report should change from “no match” to “unavailable”. If the two revisions are different and only one is readable, keep its evidence and say the search is partial.

Before designing the interface, ask **what would entitle us to make this negative claim?** That gives us three different things to check: the requested sources, evidence of a successful read, and whether any expected read failure can escape without an outcome.

## What the types bought us

At `74b68f6` we already handled those cases. We added two contrasting checks at `a742777` before changing how the software represents them. One is a [shared-commit regression](../../software/roam-notebook-search/test/search.test.ts); the other [exercises the native tool](../../software/roam-notebook-search/test/search.feature) with a known but unreadable trial and a useful main.

We expected plain types to protect the evidence needed for a miss and Effect to track a failure until we handled it. In separate disposable copies we introduced each mistake below. Each compiled at `74b68f6` and failed both its existing search tests and its acceptance suite. **Both** the stronger plain implementation at `8ead0e4` and the Effect variant rejected the corresponding edits during strict checking.

| Mistake | What stopped it |
|---|---|
| Return an empty page list on failure. | A [readable snapshot](../../software/roam-notebook-search/plugin/snapshot.ts) needs a commit and at least one page. |
| Return only the current role instead of the pair. | Search accepts one resolved snapshot labelled both ways, or a current and a main outcome. |
| Use a known commit instead of loaded pages to decide whether to report a miss. | [The function deciding match or miss](../../software/roam-notebook-search/plugin/search.ts) requires a readable snapshot. |
| Say “complete” if **some** reports succeeded. | A complete answer requires a list narrowed to searched reports. |

These checks move errors earlier. They do not prove the input genuine or the report list exhaustive. Filtering out unreadable inputs *inside* the report builder still compiled in the plain version. Inventing one blank page compiled in both. The search tests rejected both shortcuts.

## What Effect added

[Effect](https://effect.website/docs/getting-started/the-effect-type/) separates success, expected failure and requirements. Following [De Goes on typed errors](https://degoes.net/foundations-of-quality-software-2026/01-typed-errors/), we tried removing the recovery step. A plain promise still compiled and rejected at runtime, losing the search result. In the variant below, returning `read` without recovery failed: `"Unreadable"` isn't assignable to `never`. **Removing the explicit return type too made it compile.** `runPromise` accepts an effect that can fail.

This was the replacement for `read` in the isolated copy of `8ead0e4`, not a second maintained implementation:

```ts
import * as Effect from 'effect/Effect';

function load(git: Git, commit: string, signal?: AbortSignal): Effect.Effect<Resolved, never> {
  const read = Effect.tryPromise({
    try: () => pagesAt(git, commit),
    catch: () => 'Unreadable' as const,
  }).pipe(Effect.map(pages => ({ commit, pages })));
  return read.pipe(Effect.catch(() => {
    signal?.throwIfAborted();
    return Effect.succeed({ commit });
  }));
}

function read(git: Git, commit: string, signal?: AbortSignal): Promise<Resolved> {
  return Effect.runPromise(load(git, commit, signal));
}
```

Only the page read was wrapped. The adapter classifies every rejection there as one expected failure. It cannot prove that classification correct. An abort can still throw outside that channel. With a synthetic Git call that aborted during this read, both versions rejected with the caller's reason. We didn't test all cancellation timings.

As a control, a plain promise of a tagged success or failure also prevented reading the success value without checking the tag. Bypassing that wrapper with a direct promise still compiled and failed the search tests. None of these designs eliminates the need to test broken reads.

## Cost and decision

With the [isolated toolchain](../../software/roam-notebook-search/guide.md#try-it-in-isolation), plain, tagged and Effect variants passed `bun check --no-script`, `npm test` (18 tests) and `npm run acceptance` (17 scenarios, 125 steps). The new types required updating synthetic inputs, not the native response. The separate packaging check remains blocked by the missing human-owned README.

Effect 4.2.2 was not a drop-in import. The plugin-only fixture lacked a dependency declaration. Loading the development tree as a package then failed to resolve a host API within the allowed build boundary. For the passing run we declared the exact dependency, staged a clean package with the plugin and installed Effect, and supplied the dependency to the rollout fixture too. The assertions stayed the same. These were isolated Pi Roam 1.11.0 test servers, not an installed upgrade. The private notebook verification record retains the variants, diagnostics, setup failures and check outputs.

One local catch currently serves the whole page read. We would revisit the extra packaging if different failures required different recovery across several operations. This comparison says nothing about whether the same choice is right for a larger workflow.

## Follow-up · 2026-12-28: Did either new test become redundant?

**Keep both.** We previously counted mistakes rejected by the compiler. That doesn't count tests we can remove. A test that catches one of those mistakes may also be the only check on another promise.

We reviewed the two cases added at `a742777` against [AC-4](../../stories/consult-notebook-first-0460366d-c506-4398-a3e3-bf8313f918d1.md#ac-4). Before checking, we predicted each would uniquely catch one of the mistakes below. We changed one thing at a time in disposable copies of `69c811d` and the Effect variant above. No test was disabled. Both unmodified versions passed all 18 Node tests and 17 acceptance scenarios. All four faulty copies also passed strict type checking.

| Deliberate change | Only failing check in each version |
|---|---|
| In `pagesAt`, stop requiring the index. The other pages still satisfy the nonempty type. | [Shared commit without an index](../../software/roam-notebook-search/test/search.test.ts#L233): the search said “no match” instead of “unavailable”. All 17 scenarios passed. |
| In `answer`, return no hits if the first source has no pages. Leave the reports alone. | [Unreadable trial with useful main](../../software/roam-notebook-search/test/search.feature#L116): main correctly reported a match, but the agent received zero excerpts instead of one. All 18 Node tests passed. |

The private test-retention record contains the edits, compiler output and both suites' results. These are counterexamples to removing either check without replacement, not an assessment of the rest of the suite.

The second case suggests a discovery question: **when one source fails, what must the reader still be able to do?** Here the reader must be able to cite the other source. Checking only its status would have missed the failure.
