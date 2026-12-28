# Can a search report matches and show nothing?

2026-12-28 · Follow-up to [two tests we couldn't remove](2026-12-28-notebook-typed-errors.md#follow-up--2026-12-28-did-either-new-test-become-redundant).

**A matching source can be absent from the display. All matching sources can't be.** Five higher-ranked sections can push a sixth off the screen. But if current is unreadable and main matches, the reader still needs something to cite. A correct status alone doesn't help.

At `01c0e8a` two mistakes compiled: stop requiring the index, or hide all excerpts when current is unreadable. We expected to reject both by changing what the functions must return. We also predicted that losing evidence *before* computing the reports would still compile. These are checks of [the existing partial-search promise](../../stories/consult-notebook-first-0460366d-c506-4398-a3e3-bf8313f918d1.md#ac-4), not a test of whether a builder would discover it unaided.

## Use the value you checked

At `f6815ab` the [reader](../../software/roam-notebook-search/plugin/snapshot.ts) gets the index's Git object ID instead of asking whether the path exists. The same ID supplies the final page, whose path must be `notebook/index.md`. Removing the presence check now passes a possibly missing ID to the blob reader. Strict checking rejected it. This cost one net line in the reader and required an index in synthetic inputs.

Substituting the first available ID for the missing one still compiled. The shared-index test caught the false miss. An ID is a string, not proof of origin. The required entry and experiment are still runtime checks.

## Try losing the same evidence in three places

At `6fa0e9e` the [answer type](../../software/roam-notebook-search/plugin/search.ts) permits an empty display only alongside reports without matches and no truncation. This is a one-way rule. It doesn't require every reported source to appear or every hit to have a matching report.

We made one change per disposable copy. Each time, when current was unreadable, we substituted an empty list at the indicated step. Main still contained the answer.

| Where we hid the evidence | What happened in plain TypeScript |
|---|---|
| Final `hits` field, leaving the reports alone | Rejected during type checking. The reports could include `matches`. |
| Result of `cite`, before checking the first hit | Compiled. The tool failed with “Missing evidence for a match”. |
| Result of `findMatches`, before deriving either reports or hits | Compiled. Main falsely reported “no match”. |

The [same native scenario](../../software/roam-notebook-search/test/search.feature#L116) caught both runtime failures. Keeping current's selected sections and discarding main-only selections when current was readable also compiled. Five scenarios failed, including the conflicting cutoffs.

Two details mattered. Using `.at(0)` made the first hit potentially absent even under this project's strict settings. Removing the check then failed compilation. And a handwritten type predicate let us claim a known commit meant a successful search. Letting TypeScript infer the narrowing instead rejected that wrong check. The generic `coverage` signature preserves both relationships without a handwritten predicate.

## Does tracking more effects help?

We extended the [Effect 4.2.2 variant and staging procedure](2026-12-28-notebook-typed-errors.md#what-effect-added) to the whole comparison. We kept sequential ref lookup and concurrent page reads. The outer `compare` returned `Effect.Effect<Comparison, never>`; only `snapshots` called `Effect.runPromise`. In the generator we used this pattern for worktree and ref lookup:

```ts
function attempt<T>(request: () => Promise<T>) {
  return Effect.tryPromise({ try: request, catch: () => 'Unavailable' as const });
}

function optional<T>(request: () => Promise<T>) {
  return attempt(request).pipe(Effect.catch(() => Effect.succeed(undefined)));
}

// Inside the generator:
const primary = yield* optional(() => resolve(git, 'refs/heads/main'));
```

As predicted, replacing `optional` with `attempt` for main failed compilation: `"Unavailable"` isn't assignable to `never`. Dropping the corresponding promise recovery compiled and failed the [missing-main scenario](../../software/roam-notebook-search/test/search.feature#L36). But recovering both ref failures **together** in Effect by returning two missing refs compiled and failed that same scenario: it lost current's valid answer. Tracking errors didn't tell us what recovery must preserve. The index and final-display mistakes were rejected with or without Effect.

As a plain control, we tried both ref lookups in parallel with `Promise.allSettled`. Switching to `Promise.all` broke the status checks at compile time. A direct extra awaited main lookup bypassed them and failed the missing-main scenario. Parallelism also changed cancellation in an isolated probe: we aborted immediately before launching Git for main. The sequential versions rejected with the caller's reason; the parallel version returned two unavailable sources. Aborting before the first ref returned two unavailable sources in all three. These timings repeated three times each. We didn't establish a cancellation contract or test all timings.

## Decision and limits

Using [isolated synthetic repositories](../../software/roam-notebook-search/guide.md#try-it-in-isolation), the old implementation, index change alone, both changes together, wider Effect and parallel control all passed strict Bun, 20 Node tests and 17 acceptance scenarios (125 steps). This includes a zero-byte index, tied scores and six main matches with unreadable current. We corrected the initial blank-page fixture at `b67c456` because the page helper adds a newline, then repeated the checks. The private comparison record retains the copies, diagnostics, test results and cancellation probe. No live trial. Packaging still lacks the human-owned README.

I'd keep the index change. The answer type is a useful comparison, not my delivery choice yet. It adds eleven net lines to search, requires explicit empty-result handling in tests and adds a possible throw. The worker just serializes the result. Keep plain sequential ref recovery and the behavioral checks. These examples don't establish that either original check is redundant in the expanded suite.

Next time, ask **what must still be available when a step fails, and which outputs could agree with each other while both are wrong?** Compare the result to an independent fact. Here it was the passage committed on main, not the status computed by the same search.
