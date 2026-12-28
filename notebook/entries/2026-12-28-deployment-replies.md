# What evidence makes a deployment report usable?

2026-12-28 · [PR #8](https://github.com/RubberSideDownTech/mission-driven-software-factory/pull/8), client only. **All 35 existing scenarios passed after we removed the check that verification had resource references.** The new evaluator caught the altered client reporting a simulated verification with none. A nonempty list in the type of a verified report stopped the same edit before execution. Effect wasn’t needed for that.

## What a replacement needs to know

A successful command means the pipeline gave a usable answer. It doesn’t mean installation succeeded. Ask three questions before generating a client:

- **Which request and operation does this answer?** The same accepted state can describe a first submission, a repeat or a status read. Only the repeat says nothing new started. Check both the message and the actual sequence of requests.
- **What evidence makes the claim valid?** Verified needs at least one resource reference. Other states can have none. A simulated verification still isn’t live evidence. The client can compare IDs, but only the service can establish their binding to a release and target.
- **What should the operator do next?** A report of unknown is a completed query (exit 0): reconcile without resubmitting. A lost reply is no usable answer (exit 1): read status for the same ID. Never retry the submission automatically.

These distinctions came from the [story](../../stories/submit-deployment-ec157ad1-b3d3-4c52-9f7a-398046056a62.md), [help](../../software/factory-deployment/usage.txt) and [protocol](../../software/factory-deployment/commands.md#pipeline-interface), with the original implementation available. They are retrospective prompts, not evidence that an interview would have uncovered everything.

## What the compiler prevented

We [predicted](../experiments/deployment-replies.md) that the original already constrained submission states, that richer types would add protection for verification, and that plausible values in the wrong places would still compile. We changed one thing at a time. The two alternatives share [one decoder and renderer](../../software/deployment-replies/report.ts); only the way they supply the exchange and represent failure differs.

| Mistake | Original | [Plain TS](../../software/deployment-replies/plain.ts) | [With Effect](../../software/deployment-replies/effect.ts) |
| --- | --- | --- | --- |
| Construct submitted/running | Rejected | Rejected | Rejected |
| Remove the nonempty evidence check | Compiled | Rejected | Rejected |
| Omit the exchange dependency | No equivalent service argument | Rejected | Rejected |
| Declare the read infallible while returning expected failures | No explicit failure type | Rejected | Rejected |
| Ignore the reply ID, turn unknown cost into zero, or swap target and release (three edits) | Compiled | Compiled | Compiled |

Rejected means strict checking failed for the intended reason, not that the executable happened to fail. Removing the guard left a nullable, possibly empty list where construction required a nonempty tuple. A type predicate can itself be wrong. Keep testing untrusted input.

## What execution exposed

All three controls passed strict checking and the same 35 scenarios (305 steps). The [independent grid](../../software/deployment-replies/evaluate.ts) returned identical observations across builds: 34 usable replies and 96 unusable. We checked each configured request, including the call, output, error and exit, not just totals. The existing scenarios separately checked lost replies and repeat submissions.

| Compiling edit | Builds | Existing scenarios failing out of 35 | Grid cases failing out of 130 |
| --- | --- | ---: | ---: |
| Omit verification evidence check | Original only | 0 | 8 |
| Ignore ID | All three | 1 each | 4 each |
| Substitute zero for unknown | All three | 5 each | 2 each |
| Switch target and release | All three | 9 each | 34 each |

The eight extra detections were one mistake: empty or unknown references on a status or repeat, with either mode label. The typed alternatives prevented that edit earlier, but the new examples protect even a replacement with different types. Keep them. Neither wrong costs nor reversed labels changed the number of successful queries. In the last row every usable answer still contained both identifiers, each under the wrong label.

**A gap in our own check.** After freezing the comparison, review suggested truncating pending advice to “Not submitted.” The original observer accepted that altered output without any next action. We strengthened it to require checking the selection before deploying. Both observers rejected a target/release swap and accepted the correct neighbor. Replaying the 1,690 captured observations through both checks gave the same failing case IDs in every build. This was a follow-up on the observer, not another client run or a planned edit. These checks constrain some wording but don’t rule out every contradictory instruction.

## What to keep

Try the nonempty evidence boundary again. The original report module was 58 lines; the shared alternative was 90, plus a 16-line plain adapter or a 26-line Effect adapter. Both required client wiring and one more file in the fresh checkout. The verification rule now appears in the evidence type and its runtime check, rather than just a guard. That is more to maintain. [Effect](https://effect.website/) tracked the service and expected failures across composition, but explicit TS parameters and return types caught the same mistakes here without another dependency. We saw no unique reason to add it for this operation. Nothing in either service type grants permission.

We haven’t shown [regeneration](2026-12-14-stories-and-regeneration.md). Next, give a fresh builder the agreed behavior and examples but withhold the source and the evaluator. If the builder gets the states right but omits the operator’s next action, revisit what the agreement says about recovery before adjusting the model.

## Retrace

Follow the [replay notes](../../software/deployment-replies/replay.md). Baseline `b5e2464`, plan `90e9062`, frozen evaluator `b2eac9c`, builds and edits `e72a46e`, revised check `d61fff0`. A fresh reader checked expectations against the contract without the implementation before modeling. The grid combines a finite action/result/state/mode matrix with selected variations. It isn’t exhaustive over network faults or arbitrary data. The first evaluator failed strict checking on possibly absent advice; that was setup, not detection.

We used disposable ARM64 Linux guests without external networking, Node 26.15.1, Bun 1.4.5, Effect 4.2.2 and a local synthetic pipeline, including for the label `live`. Private run `deployment-replies` retains inputs, diagnostics and observations. No deployment, real authorization, durable deduplication or human use was tested.
