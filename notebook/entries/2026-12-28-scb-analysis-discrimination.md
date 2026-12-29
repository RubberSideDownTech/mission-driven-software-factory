# What 300 ms hides in an SCB report

28 December 2026 · Local synthetic comparison · [Prediction and design](../experiments/scb-analysis-discrimination.md)

A builder takes 100 ms, then 200 ms. Switch those times between attempts and the checkpoint still totals 300 ms. The original analysis checks accepted that switch. They rejected a wider change that also switched charges, because another example tied a zero charge to a particular attempt. That rejection told us nothing about whether the time belonged to the right attempt.

## What changed

We kept `scb analyze` at `bfdc5601e8768daa65a37ae01a0afea134357452` and revised only four [original acceptance features and their steps](../../software/scb-analysis/tests/) in a separate test suite for the [proposed analysis story](../../stories/read-one-scb-trial-for-comparison-a317e417-5226-47ae-bd6e-f257804c82ac.md). This tests reading retained histories, not whether a controller should retry work.

The test links below point to the **original** tests. The revised suite is not included here. The [proposed regression examples](../experiments/scb-final-code.md#separate-regression-checks-to-preserve) show the contrasting inputs.

For each of eleven deliberate errors, we ran both suites against the same modified source in isolation. Each error started from the same reference. In a separate pair, the unchanged reference passed 108 original and 114 revised Cucumber scenarios, plus 18 Bun tests each. Type checks passed throughout. The revised suite rejected all eleven wrong versions. The original rejected three.

| Wrong output | Original | What distinguished it in the revised suite |
| --- | --- | --- |
| Treat exit zero as absent in the pinned execution report | Accepted | [AC-4](../../software/scb-analysis/tests/ac-4.feature): two collected tests, three outcomes. The third test passing instead of failing must still reconcile, now with 3/3 and a solve. |
| Use the first erosion value as the mean | Accepted | [AC-5](../../software/scb-analysis/tests/ac-5.feature): 0.25 instead of 0.50; after a wrong link, 0.50 instead of 0.625. |
| Replace attempt totals with stage times, for both roles or grading alone (two versions) | Accepted both | [AC-7](../../software/scb-analysis/tests/ac-7.feature): 900 instead of 300 ms for implementation; the grading-only version exposed 200 instead of 70 ms. |
| Lose observed effort | Accepted | Requested medium, observed high, not unknown. |
| Reverse implementation durations | Accepted | Check the ordered attempt identities and times in both directions, with the sum held fixed. |
| Add missing times as zeros, or discard measured zeros (two versions) | Accepted both | Missing diagnostic duration makes grading time unknown. A recorded 0 ms leaves the known 70 ms intact. Each error failed on its own side of the pair. |
| Ignore a collection count conflict; swap charges as well as times (two controls) | Rejected both | Inventory disagreement still withholds a score. The legacy zero and new charge checks expose the swap. |
| Promote a passing file despite interrupted evaluation | Rejected | AC-4 already caught this. The revised [AC-6](../../software/scb-analysis/tests/ac-6.feature) example also holds a 19/19 diagnostic file fixed and changes its index status. Only a selected grade shows counts. Neither case earns a strict solve. |

## How far this goes

The six previously missed errors behaved as predicted. Among three additional challenges, dropping a measured zero and substituting only grading time revealed two more gaps. The interrupted-file example makes a boundary explicit, not a newly detected error. Only the collection-count control also failed an internal test. We checked report assertions, not just nonzero exits.

These are weaknesses of the earlier checks, not defects found in the reference. The errors were chosen, several after earlier probes, and are related. The result cannot estimate the fraction of unknown mistakes the checks catch or establish that the story is sufficient for regeneration.

An authorized reviewer can retrace the comparison in the private SCB Phase 2 study for this date. It retains the design snapshot, exact test diff, variant patches, harness, per-run hashes and logs. Compare each variant with its reference and its counterpart across suites. We used Bun 1.4.5, Node 26.15.1 and Cucumber.js 13.3.0 on Linux with local dependencies and synthetic trial files. A relay launched the real CLI under file and syscall restrictions without network or credentials. Initial process-limit and type-root setup failures preceded the comparison; we used a bounded higher child limit and copied dependencies into the isolated export. No live trial ran.

The [next synthetic comparison](2026-12-28-scb-time-layers.md) looked for other timing errors. A different question remains: ask a human to read the examples without step definitions. Can they tell which diagnostic count belongs in the report, which attempt took longer and when a total is unknowable? If the decisive fact is hidden, revise the example before using it to judge a replacement. A green suite cannot answer that question.
