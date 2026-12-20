# What would justify changing how we run workers?

2026-12-19 · The December 16 private environment and resource notes and December 17 registration and infrastructure notes suggest starting with a failure we can explain rather than comparing platforms feature by feature.

**A blocked launch.** The smoke test used a different environment. Ask separately: can this configuration do the work, is it registered, and who may create or change it? An operator granting permission and an operator relaying an existing status look similar in a timeline. [Ask the operator to challenge it](2026-12-17-evidence-assisted-eventstorming.md).

A preflight can reject inconsistent settings without demonstrating remote admission. In a future authorized rehearsal, use only the intended environment. Check effective access, transfer, result retrieval and release. A stopped worker in the earlier account still occupied storage. Check disposal separately. Hiding a token does not prevent an unwanted action through an allowed service. Can the worker request its assigned job without gaining the power to provision others? Keep [containment](../../decisions/0006-contain-agent-execution-through-infrastructure.md) fixed.

**A lost reply.** Suppose the service creates a run but the caller never learns its identity. Deduplicating a coordinator message may not prevent creating a second paid run. Before retrying, can we reconcile the request with an existing run? Can we recover its state if the worker identity survives but its files do not?

Reopen platform selection when we have a concrete recovery problem. First compare recovery under the same interruption, permissions and budget, using a fake service before considering live work.
