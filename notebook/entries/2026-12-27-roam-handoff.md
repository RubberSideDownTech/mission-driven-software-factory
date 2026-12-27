# What should the factory rely on Pi Roam for?

2026-12-27 · **Use Roam to inspect and change work together.** The [earlier report exercise](2026-12-24-building-through-use.md) showed an operator and agent adapting a view during use. It left open who should own the work behind it. Ask what a replacement would need to continue the work if the Roam installation disappeared. This synthesis follows our December 25–27 walkthrough of Roam 1.11.0. It doesn’t select a deployment, workflow engine or minimum artifact set.

## Follow one failure

Suppose a test runner reports that appointment reminders stopped working. Later a client asks why patients missed reminders. These are two observations, possibly of one problem. Here’s how we’d use the walkthrough in that situation. We didn’t run this repair.

1. **Let the client check the meaning.** A client can correct “remind everyone” to “remind only patients who consented” without knowing how the factory records a behavioral contract. Show the interpretation back in domain language. Keep the engineering minimum common and let clients add constraints. Whether a particular representation works for everyone remains open.
2. **Give the question a stable reference.** Treat the interface as part of the conversation. A person can point to a run in a [shared view](2026-12-27-roam-retries.md). Send the attempt and evidence revision with the question; a later read of the selection can refer to something else. The view can change without changing what counts as evidence.
3. **Decide whether to start work.** A [server plugin](https://github.com/earendil-works/pi/blob/v1.11.0/apps/roam/docs/sessions.md) can send input to an agent without a person typing. That’s a delivery mechanism. [Factory policy](2026-12-17-event-driven-software-factory.md) still decides whether to attach the report to an investigation, open one or wait. A missing test result calls for recovering the assessment, not fixing reminder code on that evidence alone.
4. **Use an approved runbook or investigate.** Supply each [machine on the line](../../domain/glossary.md#regulated-execution--control) with the relevant contract, inputs and limits. [Roam instructions accumulate but file discovery settings can override one another](https://github.com/earendil-works/pi/blob/v1.11.0/apps/roam/plugins/prompt/README.md). Check what actually reached the machine. Enforce mandatory limits outside its instructions. For a novel case, an agent might [draft a new line](2026-12-27-composing-a-handoff.md) for review. Don’t give the drafter authority to adopt it.
5. **Check the outcome.** After an authorized change, did consenting patients get the reminders? Did attendance improve? Passing the test answers neither question by itself. Where permitted, an operator can compare recurring problems across clients. Carry forward the general lesson for review, not [private traces](../../decisions/0007-review-public-changes-before-integration.md).

## Three checks before relying on the arrangement

| If you need… | What to check |
| --- | --- |
| An independent reviewer | In our handoff two subagents had separate conversations. Roam’s [role model](https://github.com/earendil-works/pi/blob/v1.11.0/apps/roam/docs/target-api.md) treats the session’s agents as one party. Check independent judgment and [limits on access](2026-12-27-roam-grants.md) separately. |
| Work to continue unattended | In the private December 26 terminal exercise the operator closed the pane, the agent listed the still-running shell and the operator saw it again on reopening. The [machine keeps the terminal](https://github.com/earendil-works/pi/blob/v1.11.0/apps/roam/plugins/terminals/README.md). We didn’t restart the server. Check whether the **result** can be recovered, not just whether a process continued. |
| A replaceable controller | Keep reviewed definitions in Git. Preserve authorized evidence and pending obligations privately, independently of the view. [A retry with intact storage](2026-12-27-roam-retries.md) didn’t test loss of that storage. |

**Where to resume:** Take one synthetic accepted job with a lost reply from the [controller handoff](2026-12-24-roam-authority.md). Without the original conversation, can a fresh operator identify the authorized revision, find the existing attempt and tell what is still owed? If not, identify the missing record before adding automation. If yes, that warrants a recovery rehearsal, not a claim that the controller is replaceable. No controller was lost in this walkthrough.
