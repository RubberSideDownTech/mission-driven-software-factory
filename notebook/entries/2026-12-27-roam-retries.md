# Which failure did we mean, and have we acted on it?

2026-12-27 · [An event reports what happened](2026-12-17-event-driven-software-factory.md). A chat message and a test notification could both report the same regression. To keep the factory independent of the chat interface, distinguish the evidence someone meant, the message that arrived and the work it triggered. We explored those distinctions in Pi Roam 1.11.0 and its components, not a running factory.

**What was the person pointing at?** In the private December 25 widget exercise “What does Pi see?”, the agent read the current selection on request without the operator pressing Send for that selection. For a question like “Why did this fail?”, capture the attempt and evidence revision with the question so a later selection can’t change its meaning. The [earlier refresh exercise](2026-12-24-building-through-use.md) sent a selection with a message. We didn’t test a change between asking and reading.

## What survives a restart?

We submitted the same synthetic acceptance failure three times to one root conversation in [Pi Durable 1.11.0](https://www.npmjs.com/package/@earendil-works/pi-durable/v/1.11.0). Each time a fresh Node process opened the same SQLite store, submitted the text, waited for completion and closed the harness. A scripted provider counted calls. Only the third submission changed the request ID.

| Delivery | Submission returned | New calls to the stand-in |
| --- | --- | --- |
| First | Original | 1 |
| Retry with the same ID | Original | 0 |
| Same text, new ID | New | 1 |

Pi Durable recognized the request ID, not the incident. No real model, webhook or repair ran. The December 27 private retry fixture and results retain the script; to repeat it use `root.submit` with `requestId` values A, A, B and count calls with Pi AI’s `fauxProvider`.

The [December 22 note](2026-12-22-pi-roam.md) described how pending tasks can resume when storage reopens and scheduling resumes. On December 25 we asked a narrower question: could a task waiting for a test result lose its process and resume when the result arrived? Two tasks slept on distinct signals with a 60-second deadline. We exited without closing the harness. Reopening that demonstration’s SQLite store with a controlled clock, a second process at +30 seconds found both waiting. A malformed signal was rejected. A valid one completed the first task. At +90 seconds a third process resumed the other on expiry. Our task reported **no verdict**, not a failed test. The private signal demonstration retains the observations, not the temporary database. Neither task called a model.

## What the factory still has to decide

- **Did we receive it?** Chord 1.11.0’s [event members](https://github.com/earendil-works/pi/blob/v1.11.0/packages/chord/docs/events/spec.md) can drop notifications and do not replay them to late listeners. Don’t use one as the only record of a failure that requires attention.
- **Is this new work?** A stable request ID handles a retry in the case above. A different report might belong with an open investigation. Keep both observations without assuming either a common cause or a second repair.
- **Did the action happen?** Neither check interrupted an external write. Revisit the [lost reply](2026-12-19-execution-and-recovery.md) with a fake service that accepts work but loses the acknowledgment. Can a replacement coordinator find the accepted attempt without launching another? If it cannot tell, stop rather than retry blindly.

Both restart checks depended on intact storage. They don’t establish recovery after losing Roam or require the factory to use its runtime.
