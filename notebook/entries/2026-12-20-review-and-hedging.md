# Do reviews make instructions clearer or just longer?

2026-12-20 · During publication cleanup, the operator asked why the [SCB instructions](../../software/scb-problem/README.md) listed several things a successful run or local test could not prove. The useful action was simple: confirm worker disposal before launching again.

We found similar wording in research notes. Our glossary review asked what each status “does not establish” and our experiment review asked what a test “cannot establish”. We changed those prompts to ask what happened and which decisions the evidence supports. We also shortened the documents and changed writer guidance at the same time.

**Hypothesis:** Reviewers reward explicit caveats more reliably than clear instructions. An alternative is that writers already imitate examples full of caveats. The cleanup alone can’t tell us which. See [writer versus reviewer effects](2026-12-19-specification-effectiveness.md).

## What to watch

For the next three documentation changes, keep the first draft, review finding and revision together privately. For each added warning, ask: **What would a reader do differently?** Record warnings already present in the first draft, additions requested in review and useful instructions lost during editing. Include changes with no warnings.

If additions cluster after review, compare the old and revised [experiment review](../experiments/experiment_spec.md) on a synthetic worker-recovery experiment. Hold the model, context, budget and all other rules fixed. For the old wording, replace the final two rules with:

> Identify guardrails, stopping conditions and any choices that must be fixed before running. Make clear what would block a run or limit interpretation.
>
> Identify the evidence to retain, where to find it and what this test cannot establish. Do not claim general improvement from a single comparison. Record results in a notebook entry without rewriting the prediction.

Use fresh reviewers for each combination of wording and brief:

- The brief says to verify disposal in Daytona before retrying. Does the reviewer still demand a disclaimer?
- The otherwise identical brief says to retry after a controller timeout without checking the remote worker. Does the reviewer catch the missing step and explain the risk of a second active worker?

Have a fresh reader decide whether to retry and explain why. Prefer the shorter guidance only if readers still make the right call. If the extra prose starts in first drafts, vary the writing examples next. If readers make a costly mistake, investigate whether a [deterministic check](2026-12-16-minimum-sufficient-constraints.md) can prevent it.

Add a dated follow-up with the contrasting cases and what changed our decision.
