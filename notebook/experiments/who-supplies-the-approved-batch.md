# Who supplies the approved batch at delivery?

28 December 2026 · Separate local simulation after the [declaration exercise](before-the-author-call.md). Its consumers could type check a copy with different contents. That alone says nothing about what would be sent. Is it worth moving the choice of contents out of the delivery caller's hands before implementation?

Start **after** a valid two-finding batch is approved under [AC-1](../../stories/authorize-document-edits-60acbfaf-d628-4ac3-83f3-c0a1d9ecf871.md#ac-1). Assume the correct issuer and an in-process, synchronous, nonthrowing recording receiver. Use a synthetic contract and two explicitly targeted edits including prohibitive wording. No checks of the approval process, routing policy, actual author, historical replay or ledger.

Compare fresh designs, not implementations attributed to any participant:

1. A private-field class carrying a deep copy of the approved batch, passed back to a sender that reads its public fields.
2. A delivery operation that captures the deep copy and the receiver. No replacement content parameter.
3. The same operation with a local single-use guard shared by copies of the operation.

Hold the receiver and approved contents fixed. Try unchanged delivery, changed original input after approval, an assignment-style copy with a different draft or just the first finding, two uses through the original and a copy, and a separate equal-looking authorization. Check exact received values and number of calls, not a “sent” result. A new approval is a separate synthetic decision, not a claim about retry policy. Separately try passing replacement data directly to the no-argument operation under strict type checking. As a negative control, replace its deep copy with a shallow copy and change a nested field.

I expect an extra field on a copied operation to compile but not alter the delivery. I expect only the guard to prevent a second call for the same authorization, and shallow copying to expose a changed finding. If capture protects the batch without blocking independent approvals, try it with a real adapter in a future study. If the receiver sees the wrong payload, trace who could still change it. If a permitted control fails, results are inconclusive: diagnose before deciding. No inference about retries, concurrency, restarts or malicious callers.

Freeze inputs and expected observations before running. Use only isolated synthetic TypeScript with `bun check --no-script` and a local recorder in the restricted Linux export, no credentials or network; 70 seconds per command. Stop on containment or setup failure. No changes to factory software. Keep the program, controls, diagnostics, observations and hashes privately with the before-builder study indexed by the suite-audit journal. Record findings separately.
