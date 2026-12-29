# Can a reader see why the wrong SCB report is wrong?

28 December 2026 · Phase 2 · Design for a local synthetic comparison. No change to the [analysis story](../../stories/read-one-scb-trial-for-comparison-a317e417-5226-47ae-bd6e-f257804c82ac.md) or to how runs are executed.

We need examples that distinguish wrong answers before relying on them to evaluate a replacement. Does making the decisive inputs and outputs explicit also let the checks reject those errors? Test discrimination here. Ask independent readers whether they can tell what changes without seeing step definitions. Agent review is not a human comprehension test.

## Prediction

Earlier synthetic checks at `ef30102` missed six wrong versions. I expect the original suite at `bfdc560` to accept each again and the revised suite to reject each at the relevant output. These are known failures of detection, not a blind sample. Test the following changes separately:

- AC-4: discard a pinned success because its execution exit is zero.
- AC-5: report the first contributing erosion value instead of the mean.
- AC-7: substitute controller stage time for attempt time; drop observed effort; reverse implementation durations without changing their sum; count unknown time as zero.

Keep two controls previously caught: ignore a collection count conflict, and reverse both durations and charges. Both suites should reject them. Also try three related mistakes not in the original six: lose a measured zero duration, substitute only the grading stage time, or promote a passing file despite an interrupted evaluation. Predict the revised examples will reject all three. Record misses and earlier detections too.

## Comparison

Pin the reference to `bfdc5601e8768daa65a37ae01a0afea134357452`. Use the same synthetic inputs within each suite for the reference and each single change. Change only the acceptance examples and their supporting steps between suites. Compare the full analysis suites, not selected scenarios. Exercise the actual analysis CLI, inspect its report and check each failure against the intended distinction. Run the component type check and internal tests as well. Never apply an intentional error in the worktree.

Require the unmodified reference to pass both suites and existing controls to stay effective. A timeout, type error, broken fixture or unrelated failure does not demonstrate detection. If a case survives, retain it and reassess the example. If a valid result fails, investigate before changing the expectation. A clean comparison supports only the measured distinctions; it cannot establish the completeness of the contract.

Use fresh local exports with no credentials, private benchmark inputs, network or workers. Limit each suite to 140 CLI calls and each invocation to 4.5 seconds; stop on a containment failure, resource limit or ambiguous observation. Keep the fixture version, harness, candidate digest, individual changes and outputs in the private SCB Phase 2 study for this date. Record results separately. No publication of study materials, live runs, production changes or regeneration.
