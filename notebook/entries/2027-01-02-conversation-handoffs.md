# Did the conversation change what anyone owes?

2 January 2027 · Three unfinished interface investigations and an earlier interview rehearsal raised the same question. If a person comments, two models agree, or someone submits a fix, what can the next person safely conclude? These are handoffs from prototypes and source readings, not results from live client use.

## Did we learn the rule or supply it ourselves?

In a [simulated deployment interview](https://github.com/RubberSideDownTech/mission-driven-software-factory/blob/c1422697d1b4a67319ab9b51515b907b2ed4db60/notebook/entries/2026-12-26-synthetic-discovery.md#L11-L23), two interviewers distinguished unknown cost from known zero. The simulated operator had volunteered both cases in the same answer. Neither established whether the distinction carried to another operation. The rehearsal couldn’t tell us which prompt would help a real interviewer more.

A better question for a concrete case: [both edits survived, but the selection for the next commit disappeared](https://github.com/RubberSideDownTech/mission-driven-software-factory/blob/c1422697d1b4a67319ab9b51515b907b2ed4db60/notebook/entries/2026-12-26-domain-refinement.md#L13-L25). Does that count as preserving the work? Ask separately about an update and reopening a mission. The [deployment discussion](2026-12-31-roam-deployment-lessons.md) already changed the goal from producing a plan to providing a working installation. Don’t revive the plan as the goal just to reuse its evaluation.

## Does a comment still stand?

In the Tinka exploration, a simulated comment referred to one revision. A new revision arrives. Should the old comment remain visible as history, or does someone still owe an answer? Those can both be true. Keep the original target and ask what closes the obligation. The December 31 exercise, *Does the comment still stand?*, has no recorded operator result. No native plugin was delivered.

A person might select a row while an agent supplies an identifier. Both need the same meaning even after a reorder, not necessarily the same controls or permissions. Keep [exploration separate from delivery](2026-12-31-explore-or-deliver.md). The related change to DR-0010 at local revision `4264697` is a proposal.

## What did the council actually receive?

The Council Room prototype aimed to let a person ask several models for independent opening answers. An empty subagent tool list alone wouldn’t establish that: [Roam 1.11.0’s harness](https://github.com/earendil-works/pi/blob/v1.11.0/apps/roam/docs/harness.md#L676-L684) still allowed peer messages. The prototype used text requests directly instead. The team reports that a simulated provider saw the opening question and instructions without tools or peer answers. Supplying a tool made the check fail.

To retrace the check, see the local candidate `0efb5b2`, `software/council-room/test/room.feature` and `software/council-room/test/steps.ts`. This wasn’t a browser trial, a live provider call or independent acceptance of the plugin. Packaging still needs a human-written plugin README. Before pursuing rollout, ask whether a person can spot a remaining objection after the models appear to agree. Agreement is advice, not approval.

## Has the customer received help?

[Ultimate and Kurowire](2026-12-29-hybrid-factory.md#where-to-resume) weren’t run. The follow-up *Harbor* sketch left a distinct decision open: does the team oversee software and direct agents here, or also handle customer cases here? Oversight first was a suggestion, not an agreement.

Return when a service owner has one permitted, de-identified case. Can they distinguish what is live from a preview, what was reviewed from what an agent suggested, and who is helping the customer now? A submitted change alone answers none of those questions.
