# Does a stopped trial need a recovery command?

26 December 2026 · Walkthrough of the [manual procedure](../../software/scb-problem/fabro-grade/interruption.md) at `7c154ba`. After the [interruption controls](2026-12-26-scb-interruption.md), we wanted to know whether a fresh operator could make the next decision without new software. We expected them to recognize an unresolved worker, preserve the result and avoid another dispatch. A wrong worker ID, an assumed removal or a retry would count against the procedure.

## Same file, different decisions

We made two synthetic stopped trials from the [v1 example](../../stories/fixtures/scb-handoffs/v1.json) and [synthetic archive](../../software/scb-analysis/tests/synthetic-trial.cjs). Both had a normal first grade, a reported implementation timeout at checkpoint two and an unstarted third checkpoint. We reversed the result rows, not the plan. Both had **identical second evaluation files**.

- In one trial the index selected a diagnostic grade. Both workers at each attempted checkpoint had matching removal records and reported inventory absence.
- In the other, the second grading attempt was still marked started, with no indexed verdict, submission or checksum. The private dump summary for that grader showed two releases with successful outcomes. One also reported a stop timeout. Neither removal receipts nor an inventory observation were available for that worker.

A fresh agent received the instructions and synthetic record extracts, without the previous conversation, a report or direct shell access. Before seeing any scores it recommended keeping both trials stopped and singled out the correct Fabro run and worker for immediate reconciliation. It requested the documented offline commands. We ran them on its behalf against relocated copies, with only Bun, scb and cmp on PATH. Both pairs of reports agreed byte for byte and trial file hashes were unchanged.

After seeing the reports, the operator distinguished 1/11 tests passing on the normal grade from 6/19 on the selected diagnostic. It did not count the latter as a solve or select the other trial’s loose file. A separate fresh agent saw report and record extracts without the operator’s conclusions and agreed. Neither inferred a total duration or a charge. These synthetic inventories were unchecked.

In a separate paper check, another fresh operator saw two unfinished implementations without launcher results. Only one partial execution log had a `fabro_run_identified` event. The operator used that ID for one escalation and reported the other identity missing rather than substituting the attempt’s run ID.

## What this changes

Keep the decision manual for now. The operator needed confirmation of fresh output directories and escalation for the unresolved worker and source provenance, not a button to rerun work. These checks tested interpretation of supplied records, not discovery in a real dump, live disposal, result restoration or independent execution from a clean checkout.

For the [commissioning handoff](../experiments/commission-scb-lab.md#independent-handoff), give the operator the actual private package without curated extracts. Watch where they need help. If they cannot find the ID, first check whether it was ever recorded. A new command cannot reconstruct a missing observation.

Retrace with the December 26 private manual-handoff record: synthetic input generators, trial fingerprints, report pairs and the separate operator and reader responses. No live workers or benchmark submissions were used.
