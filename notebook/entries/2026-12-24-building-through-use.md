# Can we discover what a tool should do by changing it during use?

2026-12-24 · **Keep trying Pi Roam for the factory UI.** We changed a working report with one operator during one conversation. That gave us a way to explore requirements. It didn’t tell us which [control plane](../../domain/glossary.md#working-with-agents) should provision workers, enforce permissions or recover unfinished work.

## What changed while we used it

[Yesterday’s Pi Roam and Rex note](2026-12-23-agentic-surfaces.md) proposed a synthetic report and a fresh reader. Instead, we tried a private, read-only view of an ongoing SlopCodeBench run. We did not compare it with plain text or test another platform.

| Version | What happened | What mattered |
|---|---|---|
| 1 · Explore | Pi generated a checkpoint map and inspector from a snapshot. The operator had to ask how to open it. | Generating a view didn’t make it easy to find. |
| 2 · Refresh | The operator pressed refresh. The widget sent Pi the snapshot time and selected problem and checkpoint. Pi replaced the snapshot; the same selection remained. | The operator could point to the work without describing it again. Pi read stored results on request. The widget didn’t poll workers. |
| 3 · Compare | The operator asked to see the [SCB leaderboard](https://www.scbench.ai/leaderboard) reference both during and after the run. Pi added a comparison tab that labels partial coverage and withholds final differences pending checks. | The question changed from “what happened?” to “when can we compare?” We exercised the final display logic with synthetic data, not a completed baseline. |

Building the view exposed a trap. The [runner](../../software/scb-problem/cli/run.ts#L130) starts with `stopped` and can [write `failed` before the grader returns](../../software/scb-problem/cli/run.ts#L194). Neither label alone proves the work ended. Show a pending verdict separately from a graded miss. Pending doesn’t prove a worker is still alive either.

The operator valued changing the interface more than the particular scores. A request made during use is a clue about a need, not proof that the view caused the idea or that others need it. We didn’t measure time saved or decision quality.

## What to reuse

Keep the [evidence and scoring rules](../../software/scb-analysis/README.md) outside the view. Let people change the presentation and share a selection. Don’t treat mutable [widget state](https://github.com/earendil-works/pi/blob/v1.11.0/apps/roam/plugins/html-widgets/README.md) as permission to act. Our selection identifies a checkpoint by position in a fixed roster, not a particular retry.

For an authorized replay, inspect versions 1–3 of **SCB · Baseline explorer** in the original private Roam session. Compare the refresh request and selection across the first two versions. The December 24 private agentic-surfaces handoff retains the unfilled template, snapshot extraction and checks. Those checks simulate the browser and agent bridge. The public repository alone cannot reconstruct the session.

## Which alternatives would change our next step?

These are leads from product documentation, not tools we tested.

| If we need… | Investigate… |
|---|---|
| Repeatable views without maintaining an app | [Cursor](https://cursor.com/blog/canvas) reports using a skill to generate failure-analysis canvases. [Claude Artifacts](https://support.claude.com/en/articles/9487310) offers editable, shareable views alongside chat. |
| The same capability in another interface | [MCP Apps](https://modelcontextprotocol.io/docs/extensions/apps) can return an interactive view to compatible clients. [CopilotKit](https://docs.copilotkit.ai/) puts agent interactions inside an application we own. |
| Operations across machines | [Rex](https://www.superlogical.com/rex/docs/) keeps remote sessions available across disconnects. [Coder Agents](https://coder.com/docs/coder-agents) provisions workspaces from templates. Evaluate [isolation](../../decisions/0006-contain-agent-execution-through-infrastructure.md) and [recovery](2026-12-22-pi-roam.md) separately. |

**Next time someone struggles with a real handoff**, let them change the view while using it. Record what they could decide afterwards and whether they request the change again. If the information was missing, fix the report. If a useful interaction recurs, try saving a recipe. Wait for a second client to need it before building a portability layer.
