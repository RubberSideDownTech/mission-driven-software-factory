# Which checks add information about implementation time?

28 December 2026 · Local Phase 3 design. [AC-7](../../stories/read-one-scb-trial-for-comparison-a317e417-5226-47ae-bd6e-f257804c82ac.md#ac-7) concerns reading retained attempts, not launching them. Can a replacement get past the existing examples while misreporting time? Which additional checks would be worth keeping before trying a replacement?

## Comparison

Freeze the analyzer at `bfdc5601e8768daa65a37ae01a0afea134357452` and use the 114-scenario [Phase 2 suite](scb-analysis-discrimination.md) (a separate synthetic test revision, not the suite in the reference tree) and 18 internal tests as baseline. Exercise the CLI with synthetic retained records. Use four independent groups of additional checks against the same builds:

- One more concrete case: 0, 7 and 7 ms at checkpoint one, then 11 ms at checkpoint two. Expect 14 and 25 ms for the first checkpoint and run.
- Generate every ordered sequence of one to three attempts from 0, 7 and unknown ms. Keep the other checkpoint at 11 ms. Check identity, order and addition, including which totals become unknown. The concrete case is in this grid: compare what the other 38 calls buy.
- Compare pairs of reports. Change the indexed order, change the controller clock alone, or increase a single duration across a one-second boundary. Check what must change and what must not.
- Challenge interpretation of a damaged duration with an omitted field, negative number or numeric text alongside valid evidence. Check that usable details survive. Include a valid numeric neighbor.

The unit of comparison is one deliberate behavior change, not one scenario. Count failures at relevant report assertions per group, including overlaps. Compare the unchanged reference and an alternative expression of the same calculation too. A reject on either needs investigation. Record CLI calls as a measure of work, not a cost model.

## Prior predictions

The earlier examples should still reject reversed durations. The single added case should expose counting just the first two attempts and combining equal durations. The grid should also expose ignoring unknowns mixed with known durations. Pairs should expose sorting attempts instead of following the index, replacing worker time with controller time or losing whole seconds. Damaged records should expose clamping negative time, accepting numeric text or losing independent input tokens. These are selected probes, not a blind trial of unknown errors.

Try hiding a measured zero at run level. We expect it to escape because the other checkpoint always contributes 11 ms in the grid. If so, change just that checkpoint to zero in an all-zero case and measure the extra detection separately. Don't credit this repair to the original groups. If a group adds no detection, check for redundant examples or missing variation before expanding it. A surviving error warrants a small counterexample, not a target mutation score.

## Limits and evidence

No production edits, regeneration or live services. Work in isolated local exports with a clean environment, restricted file access, network denied and no worker dispatch. Reset source between variants. Before measurement, freeze the exact patches, check names and fixtures. Bound each CLI call at 4.5 seconds and each test batch at 140 calls. Stop on containment or resource failure. Separate setup failures from behavioral differences. Keep source manifests, variants, harness, prediction and logs in the private SCB Phase 3 study for this date. Report observations separately; do not infer user intent from observed quirks or a general ranking of techniques from this sample.
