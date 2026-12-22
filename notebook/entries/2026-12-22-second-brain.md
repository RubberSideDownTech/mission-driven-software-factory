# What should the research assistant bring to the steward?

2026-12-22 · Design handoff from the factory steward’s research discussion. The first outcome we want is a briefing that helps the steward decide what to try from changed evidence. No assistant has been built or evaluated yet.

## The problem

The steward cannot follow every paper, repository, talk and practitioner claim about AI-assisted software engineering. A reading list would preserve that burden. The desired experience is to learn what changed, why it matters here and what to try next without first finding or watching the source. The assistant should brief the steward on consequential changes, explain unfamiliar ideas and challenge their interpretation like a research colleague.

The [charter](../../domain/charter.md) asks what to experiment with next. The research assistant would help choose a question. The [SCB laboratory](../experiments/commission-scb-lab.md) is separately establishing whether an analyst can trust the measurements. A useful briefing need not wait for a live benchmark. A passing benchmark alone would not show that a change helps a mission team.

## What we borrowed and what we haven't established

- [Karpathy’s LLM Wiki](https://gist.github.com/karpathy/442a6bf555914893e9891c11519de94f) describes preserving sources and maintaining linked Markdown summaries over successive ingests, queries and checks for stale or conflicting claims. Borrow the continuity, not unilateral authority to decide what the factory accepts.
- [Cole Medin’s Second Brain](https://github.com/coleam00/claude-code-second-brain) separates current context from dated history and organizes work around connections, skills and recurring routines. Try a recurring briefing before adding scheduling or account integrations.
- [Arrowsmith](https://pubmed.ncbi.nlm.nih.gov/9822851/) uses shared terms to explore links between different literatures. A common mechanism, such as delayed feedback in process control and coding-agent correction loops, suggests a hypothesis. It does not establish transfer.
- [LongMemEval](https://arxiv.org/abs/2410.10813) distinguishes updating knowledge, reasoning over time and declining unanswerable questions. [ALCE](https://arxiv.org/abs/2305.14627) evaluates citation support separately from answer fluency. We used their abstracts to identify checks, not to estimate how well our system will perform.

The first two sources describe designs, not controlled evidence that a wiki improves decisions here. Maintaining it may cost more attention than it saves. Compare the value of a later briefing with the effort of recovering the same evidence from earlier notes.

## What we agreed to try

1. **Purpose.** Evaluate claims, not just documents. Prefer inspectable methods and data. A weakly supported claim can merit a cheap test without deserving belief. Check whether apparent corroboration traces back to one source.
2. **First slice.** Combine discovery and memory. The [current research prompt](../../.pi/prompts/research.md) starts from a supplied topic. The proposed Pi entry point, `/research-brief`, would take neither topic nor URL. It is not an existing command.
3. **Knowledge boundaries.** Put outside reports in `research/`, firsthand investigations in `notebook/` and the linked current interpretation in `wiki/`. Preserve dated evidence and disagreements when understanding changes. A draft synthesis is not an accepted conclusion or a decision to change software.
4. **Show the work.** Propose sharing permitted originals, versions, methods, citations and findings. Explain what others cannot inspect. Attribution does not authorize redistribution. Keep restricted material, benchmark evidence and traces private under [DR-0007](../../decisions/0007-review-public-changes-before-integration.md). Do not transmit private context in public searches.
5. **Bootstrap.** Inventory a specific repository revision. Account for goals, references, decisions, implementation context, experiments, observations and unanswered questions. Check coverage against the inventory, not the successful imports. A cited but unread paper remains unread. Unresolved in-scope gaps block completion.
6. **Validation.** Check functionality, evidence integrity and continuity across fresh sessions. Require [independent review](../../decisions/0002-validate-artifacts-at-handoff.md) of durable work and human approval before integration. Technical completion does not establish that the steward learned anything useful.
7. **Scope.** Let factory goals, the research backlog and adjacent disciplines shape discovery. Look for challenges to current assumptions, not just familiar conclusions.
8. **Priority.** Initially allocate attention across runs: 60% current work, 30% emerging or unresolved claims, 10% exploration. Adjust based on impact, uncertainty, novelty and investigation cost. These are not quotas for a briefing.
9. **Execution.** Start manually on approved fixed-price subscriptions only. No arbitrary call or time caps, paid fallback or overages. Stop before uncovered requests. Preserve work on interruption; distinguish incomplete coverage from no material change.
10. **Value.** Record available usage and human effort, distinguishing unknown from zero. Follow discoveries through decisions, experiments and outcomes, including time to the first practical test. Avoid assigning speculative financial returns.
11. **Briefing.** Explain what changed, why it matters, what the reader needs to understand, the supporting and contrary evidence, the effect on a specific factory practice and the next action. Link the details. A quiet run can be useful.
12. **Practice.** Once enough is known for a safe, inexpensive test, propose it with a prediction, contrary observation and decision it would inform. Don't keep reading merely to fill a report. [DR-0008](../../decisions/0008-match-evidence-to-the-decision-and-the-claim.md) sets the evidence standard.

## First walkthrough

After bootstrapping, start without a topic. Ask the steward what they learned that they would have missed or spent time finding. Introduce a source that conflicts with an earlier claim. In a fresh session without chat history, ask what changed, what remains uncertain and which observation would distinguish the explanations. Check both original sources. Repeating the latest summary or silently overwriting the first account misses the point.

For example, if a paper treats interrupted grading as incorrect work, compare that definition with the lab's distinction between a wrong solution and a missing verdict. A first practical test could use two synthetic reports of the same interruption. Ask an analyst what to do next before explaining either report. This is an illustration, not an observed result or permission to launch a run.

## Where to resume

After the shared-contract work, revisit the draft story “Decide what to try from changed evidence” (not yet in this repository revision). Before implementation, settle one question: may the steward close an investigation with dated notes alone, or must someone also update the current synthesis? The proposed folder layout does not answer that question. Use the answer to decide whether a separate decision record is warranted.

The first two layers ask whether the steward learns something useful **and** whether earlier work improves the next briefing. If they do, revisit these later candidates in order of demonstrated need:

| Layer | Question before expanding |
| --- | --- |
| 3. Proactive discovery | With a remote event-driven environment and enforced limits, does unattended monitoring find important developments without creating noise? |
| 4. Research intelligence | Do cross-disciplinary connections produce testable questions we would otherwise miss? |
| 5. Experimental validation | Can an authorized lab comparison change a recommendation and feed the result back into the next briefing? |
| 6. Earned autonomy | Which capabilities remain dependable under independent sampling, including checks of discarded sources? |
| 7. Contribution | Can others inspect, reproduce and use our findings without exposing protected evidence? |

The raw archive location, page granularity and need for separate ingest, query or maintenance commands remain open. Use actual retrieval failures and maintenance effort to decide. No scheduler, database, custom interface or automatic experiment launcher is needed to test the first briefing.
