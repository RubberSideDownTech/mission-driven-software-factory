# When can a deployment reply justify a report?

A pipeline reports `unknown`. Or it sends no usable answer. Both might leave an operator unsure what happened, but only the first completed the query. Can a maintainer accidentally turn the second into a valid report? Before changing the [proposed client](https://github.com/RubberSideDownTech/mission-driven-software-factory/pull/8), decide whether to keep its checks, encode more of the evidence in TypeScript, or investigate Effect further.

## Fix the promise before changing the code

Use [submit and follow](../../stories/submit-deployment-ec157ad1-b3d3-4c52-9f7a-398046056a62.md), especially AC-4/5/8, [help](../../software/factory-deployment/usage.txt) and the [wire contract](../../software/factory-deployment/commands.md#pipeline-interface) at `b5e2464f650cb19ade4cda7e84835bcf38a7188a`. No feature changes. Ask the operator:

- What did we hear, about **which** request? Can the same state follow a submission, a repeat and a read? What must each say about starting work?
- What evidence must accompany verification? Who can establish the target and release? What can a simulation never establish?
- Which answers count as completed operations? If the reply disappears after sending, what may happen next and what must not happen?

The proposed answers below come from that contract, **not** a blind discovery exercise. Preserve them independently of the code. Before refactoring, freeze a black-box evaluator with expected outcomes derived from those documents, not by snapshotting client output. Have a fresh reviewer check the expectations against the documents without the implementation. Resolve disagreements against the promise; stop on ambiguity.

| Request and synthetic reply | Required observation |
| --- | --- |
| Status: report/verified with one resource | Exit 0, resource, verification review advice; simulation clearly disclaims live verification. A synthetic `live` label instead reports the pipeline's claim, not an independent check. |
| Same but resources empty or null, wrong ID, or deploy-only result | Exit 1, selected ID, no reported state, check status and do not resubmit. |
| Status: report/unknown, no known resources or cost | Exit 0, unknown state, resources and cost, reconcile without resubmitting. Empty list means none reported; zero dollars is known. |
| Deploy: submitted/accepted then existing/accepted | Both exit 0, monitor, not verified; only the repeat says nothing new started. Submitted/running is unusable; existing/running is valid. |
| Deploy accepted but reply lost; fresh status for same ID | Exit 1 and status advice, then 0 and accepted with monitoring advice. Calls exactly deploy then status, one simulated start. |

Cross both actions with all four result tags, seven states and both mode labels, holding a matching ID, one reference and a known cost fixed. Accept only status/report with any state, deploy/submitted with accepted, deploy/refused with refused and deploy/existing with accepted, running, failed, unknown or verified. For both verified routes also vary references (one, empty, null) and ID match separately. For report/unknown vary null versus empty references and null versus zero dollars independently.

Record each call's action and ID, exit, output and error. For every usable answer check mode, target, release, state, references, estimate, repeat notice or its absence and safe next action **per request**, not just totals. Vary target and release separately with distinct valid values; check the labels follow the right values. Require one call per configured invocation. Also retain the existing [command scenarios](../../software/factory-deployment/command-tests/commands.feature). The service owns identity binding and authorization. No client check proves it told the truth.

## Compare one mistaken edit at a time

Use three separate builds: original; strict TypeScript with a checked report (verified requires nonempty references), explicit failure result and explicit exchange argument; then the **same** domain model with [Effect](https://effect.website/) 4.2.2 tracking success, expected failure and the required exchange service. Keep wire I/O, retry policy (none), CLI contract and fixtures fixed. No new production dependency. Count extra code, dependencies, setup changes and places to edit one rule. These are costs to inspect, not a maintainability score.

Before scoring, pin sources, patches and locked dependencies. Use Linux, Node 26 and Bun 1.4.5. Each unmodified arm must pass [strict checking](../../software/architecture_spec.md#type-checking), the unchanged acceptance scenarios with synthetic tools and the frozen evaluator. Check an intentionally wrong output is detected and its legal neighbor accepted. Report any baseline discrepancy separately; don't tune the evaluator to it.

| Single change after decoding or at the call site | Prediction |
| --- | --- |
| Let verified through without establishing nonempty references | Original compiles, evaluator catches it. Both richer models reject construction. |
| Construct submitted/running instead of submitted/accepted | Even the original already constrains this pair. Expect three compiler rejections. |
| Omit exchange provision; separately return a fallible operation where only success is expected | Explicit arguments and results should protect plain TS as well as Effect. Check for an equivalent boundary in the original rather than adding one to score it. |
| Ignore reply ID equality; separately substitute zero for unknown cost or swap the two displayed identifiers | Expect compilation but wrong behavior in all three. |

Use ordinary edits, no casts, suppression or weaker flags. Pair each with the nearest correct use in the same build. Count a compiler rejection only for the intended diagnostic with a green control. For compiling edits, record separately whether execution refuses the mistake, which original and independent checks expose a wrong observation, or whether it escapes both. Run both suites even when one catches it. An escape needs an independently replayed wrong observation that both suites missed. Missing counterpart, broken setup, unrelated diagnostic or no demonstrated change in behavior or type guarantee is inconclusive, not prevention. Do not count a behaviorally equivalent edit as an escape.

## Limits and next step

Draft only. Require human approval of the brief and separate run authorization. Before any execution verify an isolated worker with no credentials, live services, host sockets or unrelated data, only the disposable test service and synthetic tools. Fix worker limits and record exact tools and hashes first. Stop on isolation failure, missing controls or scope drift. Keep revisions, fixtures, edits, diagnostics, call records, outputs and review traces privately under the deployment-replies run ID in the factory trace store. Record aggregate outcomes and counterexamples in a dated [entry](../entries/entry_spec.md), without changing predictions.

Compare compiler against compiler. A new rejection of an edit the original compiled, with legal neighbors preserved, warrants another trial of that narrow boundary. Reject an arm that breaks a legal case. If no new protection appears, prefer the original model. Separately, for **each** compiling edit:

- If runtime already refuses the mistake or the existing scenarios detect it, count earlier rejection as a change in timing, not new coverage.
- If only the new evaluator detects it, retain that regression case even if another model prevents the mistake.
- If both suites miss a demonstrated error, stop before choosing a model. Preserve the escape, repair the evaluator and repeat all arms as a separate comparison.
- For inconclusive cases repair the setup or narrow the claim.

Investigate Effect further only for a distinct benefit over explicit TS at comparable behavior; a missing argument alone is no such benefit. A typed service never confers permission. One comparison cannot establish ease of maintenance or regeneration. Next, withhold source and evaluator from a fresh builder, supply only agreed rules and examples and rerun the independent checks; record which clarification changed the result.

Method: adapt [counterexamples](../entries/2026-12-14-properties-and-counterexamples.md) and [regeneration](../entries/2026-12-14-stories-and-regeneration.md) with [De Goes, Foundations of Quality Software](https://degoes.net/foundations-of-quality-software-2026/) §§00–01, 04–08: distinguish checked types and failures from seeded mistakes, laws, deliberate boundary cases, evaluator checks and ordered actions.
