# Should we try Pi Roam or Rex first for a shared run report?

2026-12-23 · Research note. **Continue the Pi Roam setup and try a small shared view there first.** This is a reason to keep exploring Roam, not a choice of long-term platform. We compared documentation and a demo description, not working prototypes. The [recovery and safeguard checks](2026-12-22-pi-roam.md) still matter before switching from Pi CLI.

## What the Rex demo changed

It would be easy to dismiss Rex as a terminal and miss the overlap. [Mitchell Hashimoto’s December 21 post](https://x.com/mitchellh/status/2135139540893577598) describes a filesystem browser and data viewer registered at runtime. They look like terminals but need no shell or pseudoterminal. Blocks can expose structured methods. He describes fully graphical interfaces as forthcoming.

The [Rex overview](https://www.superlogical.com/rex/docs/) still described every block as a terminal when we checked. We couldn’t establish public availability of the non-terminal Block SDK from those sources. That needn’t block a trial: Rex already documents [discoverable API methods](https://www.superlogical.com/rex/docs/automate/server-api) and [prompts for text or a selection](https://www.superlogical.com/rex/docs/customize/custom-ui). If the work is inspecting a live remote process together, a terminal and those controls might suffice.

The useful idea in both products is an [agentic surface](../../domain/glossary.md#working-with-agents): a person can point at something in a view and an agent can identify and act on the same thing through structured data. For example, the analyst selects a particular attempt and the agent can look up that attempt without asking which row the analyst meant.

## Why try a widget here?

The [SCB commissioning handoff](2026-12-22-scb-commissioning.md) asks whether a fresh reader can reconstruct what happened after the workers are gone. A live terminal isn’t necessary for that question. [Pi Roam 1.11.0’s HTML widgets](https://github.com/earendil-works/pi/blob/v1.11.0/apps/roam/plugins/html-widgets/README.md) let an agent generate a view and share one JSON object with people. A small synthetic report and a selected attempt ID fit that model without writing a plugin.

Two limits change what we should try. Even a Viewer can change widget state, so a selection is neither a grade nor an approval. Keep the evidence outside the widget. And the widget guide directs live file or machine access to a plugin. If the analyst needs those to answer the question, reconsider the interface rather than building a second evidence store in the widget.

## What would change our minds?

First ask a fresh analyst to distinguish a wrong solution from an interrupted evaluation with no verdict, using a synthetic report. Can they show the agent which attempt needs attention and explain the next action? Compare with the same information in plain text. If the text already makes the handoff clear, keep it. If neither view works because the report omits the distinction, fix the report.

Revisit Rex when the obstacle is following running work across hosts, or when a usable custom block offers a simpler way to share that selection. Defer any integration until we see a task that needs both. No analyst trial ran for this note.
