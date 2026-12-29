# What did one plain doer solve?

28 December 2026 · **26 of 195 measured checkpoints passed every test.** We measured every implementation produced across 36 SlopCodeBench problems. A provider policy rejection left one of the 196 planned checkpoints without a submission. We did not resubmit it or count it as a failure.

## One pass, several grading conditions

From 23 to 27 December we [calibrated the plain doer](../experiments/scb-sol-medium.md) before adding review or repair. Each checkpoint started a fresh agent with the previous graded source when available, but no grader feedback. We requested GPT-6 Sol at medium reasoning effort through a subscription. Regrading used the original submissions, not new attempts at solving the problems.

| SCB measure | Result |
| --- | ---: |
| Strict: all tests | 26/195 (13.33%) |
| Isolated: all except regression tests | 42/195 (21.54%) |
| Core: core tests only | 113/195 (57.95%) |
| Individual test outcomes passed | 22,999/32,191 |
| Mean erosion per checkpoint | 0.7821 |
| Mean verbosity per checkpoint | 0.3311 |

The solve counts overlap. **16 checkpoints passed everything except some regression tests.** At 153 checkpoints, excluding regression tests still wasn't enough. When investigating where the doer struggled, look beyond regressions. These counts alone don't tell us why a test failed or how hard the code would be to change.

## What changed our interpretation?

- **The grader changed scores without changing code.** Across [182 verified pairs](2026-12-26-scb-regrade.md), strict solves rose from 15 to 20 and core solves from 57 to 106. Individual outcomes moved both ways: 7,542 gains and 186 losses. We kept the losses. Several grading conditions changed together, so we cannot assign the whole difference to one fix.
- **One recurring test accounted for five more strict solves.** The [temporary-file correction](2026-12-26-scb-write-contract.md#27-december-one-blocked-write-cost-five-strict-solves) removed one repeated obstacle, not five independent coding mistakes. For the [last withheld checkpoint](2026-12-26-scb-write-contract.md#27-december-a-file-has-to-survive-until-the-test-reads-it), the program could write the files but the grader deleted them before the test read them. Preserving them recovered one core solve.
- **The provider name was not the agent.** The [leaderboard](https://www.scbench.ai/leaderboard) reference in the brief used Codex 0.155.1 (15.31% strict, 25.51% isolated). Our [configuration](../../software/available-assembly-lines/plain-doer/workflow.toml) selected `openai-codex` for access. The first six retained implementation runs all reported fresh `api` sessions, which the [pinned backend](https://github.com/lithoscomputer/petri/blob/aaa924fbd620d3840501fd8f28b909645df7f639/crates/attractor/steps/src/agent/backend.rs#L139-L164) maps to Pebble. That sample does not verify effective reasoning effort or billing.

The brief predicted a larger shortfall on strict than isolated solves. **That prediction remains unresolved.** We lack the full denominator and matched conditions. This is a calibration, not a leaderboard replication or a uniform baseline.

## Before changing the workflow

One pass cannot tell us how often the same checkpoints would pass again. Two more plain-doer runs are under consideration, not authorized here. After review, [provider checks](2026-12-27-scb-readiness.md) and [commissioning](../experiments/commission-scb-lab.md), the useful question is whether the same failures recur when the agent, grader and limits stay fixed. Compare the new runs by checkpoint as well as by total. Keep this mixed run separate rather than averaging all three.

To reconstruct the table, start with the private 23–26 December calibration census: 182 revised grades from verified pairs plus six later grades. Add the six temporary-file grades and the final sibling-output grade from 27 December, once each. Match source seals and test identities, exclude superseded diagnostics and average quality scores over checkpoints. For the agent check, match the first six implementation records to their submitted run and doer thread events.
