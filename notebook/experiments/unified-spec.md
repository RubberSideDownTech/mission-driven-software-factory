# Can one edit change both what we build and what passes review?

Proposed pilot · Keep the live specifications and reviewer unchanged. The [decision review pilot](../entries/2026-12-21-decision-record-fit.md) showed why a document verdict alone cannot tell us whether the right behavior was checked. Before changing the interactive loop, find out whether a single statement of a requirement can guide both production and correction without a second copy in a prompt or review block.

**Prediction:** At least one single-source format will match or improve on the current format for all three tasks, including the reason for rejection and the corrected artifact, while requiring only one normative edit per change. A missed defect, rejection of the nearby valid case, unsuccessful repair or second required edit counts against that format. If the current format already needs only one edit, don't claim a maintenance saving.

## Compare formats, not models

Use isolated copies based on b6a66d7. A is the current prose plus review-contract block. B states each obligation once in plain Markdown. C uses the same wording as B with stable requirement identifiers. Preserve explanatory context, input declarations and deterministic checks across formats; don't count an identifier or a check reference as a second statement. Do not change the [human-owned spec guide](../../spec_spec.md).

For each task, prepare an earlier revision without one obligation and a later revision with it. The later A is the existing specification. Derive the earlier versions by removing only that obligation wherever stated. Count independent places that need editing to restore it, not lines changed. Do not manufacture duplication. Before execution, have the steward confirm equivalent obligations across formats and a private answer key for each pair.

| Task | Change to exercise | What distinguishes the pair? |
| --- | --- | --- |
| [Story](../../stories/story_spec.md) | Cover the promised fate of an old interface when replacing it. | Both mention the old interface in the request. Only one tests the old caller's observed result in an acceptance criterion. |
| [Decision](../../decisions/decision_spec.md) | Explain the cost or risk of the chosen approach. | Both explain a gain. Only one names the actual burden on the operator. Use an agreed independent choice, not a test of whether it deserves a record. |
| [Experiment](experiment_spec.md) | Identify an observation that would count against the prediction. | Both make a prediction. Only one specifies a result that would change the next action against it. |

## One trial per task and format

1. **Setup only:** Check that both roles receive the same spec bytes for each revision. Freeze hashes of inputs, neutral role prompts and versions. Inspect every packet for leaked answers, conflicting references and hidden artifact-specific hints. Give both roles the same task facts and necessary evidence, not the key, conversation or other outputs. Verify the pair differs only on the target and satisfies unrelated rules. Stop if this cannot be established.
2. **Produce:** Give a fresh doer the same earlier, otherwise conforming artifact and the changed spec. Ask for a revision without naming the change. Score whether it satisfies the new obligation while preserving the rest.
3. **Detect:** In separate fresh sessions review that earlier artifact under each revision, then its nearby valid counterpart under the changed revision. Expect pass, rejection for the target reason, pass. A rejection must locate the mismatch, cite the governing requirement and give an actionable correction. Never show both examples together.
4. **Repair:** Give a fresh doer the earlier artifact, changed spec and actual rejection. Have a fresh reviewer check the repair against that revision. Don't supply a missing diagnosis. Record a missed or unusable rejection separately from a failed repair.

Use one authorized model and settings for all roles with independent contexts, no tools or shared history. Rotate format order across tasks (ABC, BCA, CAB). Use identical generic instructions per role and pass the full spec to each. This isolates the document format, not the production Jev adapter. Have the steward score behavior against the key without arm labels; citations may reveal the format. Report each task separately, including unexpected changes, elapsed time, calls and measured usage. Unknown cost is not zero.

## Decision and limits

If a single-source format meets the prediction, try the simpler qualifying format on a new real handoff before changing the live adapter. Prefer B on a tie unless C demonstrably improves locating or acting on a requirement. If neither qualifies, retain A and investigate the first divergence. Missing inputs, unavailable reviews or confounded examples leave the affected comparison incomplete. One pass cannot establish reliability or model generality.

Obtain brief approval and separate run authorization. Fix the model, subscription coverage, private evidence location, scorer and fixture revisions before starting. Use synthetic tasks only, with at most nine trials and six role calls each. Stop on unexpected charges, service failure, leaked answers or changed inputs; no automatic retries. Keep the key, inputs, outputs, revisions and measurements in the private experiment archive. Record aggregate results and a safe evidence identifier in a dated [notebook entry](../entries/) without rewriting this prediction.
