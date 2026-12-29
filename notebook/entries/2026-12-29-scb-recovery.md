# Resuming a study is not the same as repeating a command

29 December 2026 · **We could continue the work, but that did not demonstrate unattended recovery.** This is an interim process observation, not a benchmark result.

The [earlier offline rehearsal](2026-12-27-scb-handoff.md) asked whether a new reader could identify a resource needing reconciliation and withhold an unselected grade. The [commissioning brief](../experiments/commission-scb-lab.md#before-a-full-baseline) asks for something more: recover without repeating completed problems or losing attempts.

According to the team's December 29 operating account, the repeated study held the single-problem runner fixed but needed separately prepared continuation steps after interruptions. An operator challenged the assumption that this was a repeatable way to run a whole study. Even if every remaining problem eventually finishes, that would not tell us whether the same controller can decide what to do after an interruption. This observation comes from the working summary of that run, not an independent reconstruction or a final assessment of coverage.

One distinction to preserve is **what stopped**. A failed evaluation setup says nothing about whether the submission was correct. A missing resource receipt means there may still be work to reconcile. Neither is the same as an observed failing test. Nor does permission to proceed to a different problem imply permission to rerun a previous one.

A separate synthetic check in the same account reported that one controller still initiated work after a shared stop. Checking again at stage entry prevented that particular ordering in the simulation. It didn't rule out a stop between the check and the start. This is a reason to test the boundary, not a measurement of safe parallelism. For authorized inspection, compare the December 29 continuation records and the separate two-controller feasibility note in the private repeat study.

**What would change the design?** Give a fresh operator a synthetic run with one finished problem, one interrupted evaluation and one unstarted problem. Can they recover the exact next permitted action from retained state alone? Repeat with a missing disposal receipt and a duplicate resume request. Inspect actual starts and retained attempts, not just a final summary. If a person still has to write a continuation procedure, keep that step explicit. This note does not select an interface, change the running study or authorize another attempt.
