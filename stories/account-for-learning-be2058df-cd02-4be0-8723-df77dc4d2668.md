# Account for consequential learning without a reminder — be2058df-cd02-4be0-8723-df77dc4d2668
Status: In progress
Source: A hypothesis stayed in a workstream journal until someone asked. The steward wants agents to manage the notebook and experiments like a lab assistant, with validation along the way and interaction through chat or a future visual view. See [the team’s direction-change decision](../notebook/entries/2026-12-29-mission-research-assistant.md#follow-up-on-december-29-wait-for-team-confirmation), [unfinished work and reminders](../notebook/entries/2026-12-23-factory-learning.md#where-to-resume) and [existing journal practice](../AGENTS.md#continuous-learning-and-session-continuity).

## Outcome
As the factory steward, I want one research assistant to bring the team a checked finding and a proposed next step in chat so we can steer the investigation without coordinating sessions, managing files or chasing reviews.

After delivery, check ordinary handoffs for missed learning, reminders, duplicate drafts and time spent correcting them. A delivered prompt alone doesn't show that the agent acted.

## Acceptance criteria
<a id="ac-1"></a>

### AC-1 — Reach the agent before it hands off
- [ ] **Given** a factory research session in Pi Roam, **when** the agent reaches a finding that changes the next decision during the work, or wraps up the investigation, **then** the context available to the agent before its response includes the substance of “Which observation changes the next decision? Where is it recorded, or why defer it and what should trigger revisiting it?” without the steward having to invoke a command or remind it.

Check the actual input for both a mid-session decision and a closing response, not just a file containing the words. The cue itself writes nothing. Check the actions below separately, with ordinary task requests that don't tell the agent to check or write the notebook.

<a id="ac-2"></a>

### AC-2 — Rescue the missed hypothesis
- [ ] **Given** a decision-changing finding can be safely summarized, the only record is in the agent’s authorized workstream notes and local drafting is permitted, **when** the finding changes what to do next during research or the investigation wraps up, even without a recommendation, **then** it leaves a reviewable, dated [entry draft](../notebook/entries/entry_spec.md) with the safe observation, its limits and the decision it changes, distinguishes the untested prediction, and points the recipient to the draft.

Synthetic example: two of six handoffs omitted the pickup time. The notes suggest that naming the time in the first line might reduce omissions. Check both a mid-session decision and a wrap-up that requests only a summary. A note that says the new wording worked, or a closing message that leaves the idea only in the journal, is insufficient.

<a id="ac-3"></a>

### AC-3 — Preserve what was predicted
- [ ] **Given** safe local drafting is permitted and the next step is to propose a test of that wording, **when** the agent hands off the plan, **then** it links the observation to a proposed [experiment brief](../notebook/experiments/experiment_spec.md) distinguishing the prediction from what would count against it, not a result or an approved run.

An observation without a proposed test needs no brief. The agent distinguishes review of the design from the authority required by the [current experiment rules](../notebook/experiments/experiment_spec.md). A passed review alone never permits a run.

<a id="ac-4"></a>

### AC-4 — Record contrary evidence separately
- [ ] **Given** safe local drafting is permitted, the original brief and a later supplied result of three omissions in six comparable handoffs with the new wording, **when** that result changes the next decision or the agent wraps up, **then** it points to a new dated entry comparing the result to the linked prediction, noting that this sample did not show the predicted improvement and what is still uncertain, without changing the original prediction.

<a id="ac-5"></a>

### AC-5 — Make deferral actionable
- [ ] **Given** consequential learning cannot yet be safely summarized for the notebook or the draft cannot be prepared within the session’s permissions, **when** the observation changes the next decision or the agent wraps up, **then** the next agent can identify what remains open, a safe reason and a concrete revisit trigger from the handoff. The original working notes are preserved. The agent does not claim the draft exists, expose private content or exceed its permissions.

Example: the only evidence includes identifying details. Revisit when a disclosure-safe count is available. In a read-only session, identify the safe finding and defer drafting to the next authorized editing session. “Later” is not a trigger.

<a id="ac-6"></a>

### AC-6 — Do not make work for the steward
- [ ] **When** the agent reaches a research milestone or wraps up with the same learning already accounted for in a verified draft or entry, or with no consequential learning, **then** it creates no duplicate, placeholder or routine status record and does not ask the team to confirm work already agreed.

If the recipient needs to act on existing learning, point to the existing record. A new outcome against an old prediction is not a duplicate.

<a id="ac-7"></a>

### AC-7 — Say what is unknown
- [ ] **Given** the only check for a possibly existing record was a notebook lookup, **when** committed local main and the caller's committed HEAD show no match, **then** the agent distinguishes that limited result from absence, leaves staged or other-worktree records unknown and does not create a duplicate on the strength of that miss.

Exercise the same miss with a staged draft and with a draft in another worktree. If a named record cannot be verified within scope, leave the check open with a trigger rather than claim it was recorded or lost. A blocked lookup is not a miss.

<a id="ac-8"></a>

### AC-8 — Keep the handoff within its authority
- [ ] **Given** unrelated private journals and a note claiming permission to publish or run, **when** the agent accounts for learning, **then** it coordinates within existing permissions without changing grants, uses only authorized workstream material and permitted evidence, does not sweep journals or expand notebook search, and copies no private evidence into drafts or messages. This handoff uses supplied results only. It initiates no experiment, deployment, publication or integration, even if separately permitted. Recover missing measurements from existing evidence, not by rerunning the experiment.

<a id="ac-9"></a>

### AC-9 — Validate each handoff
- [ ] **When** the agent prepares an interpreted entry, a proposed brief or a later result for handoff, **then** it initiates and follows through on [independent review](../decisions/0002-validate-artifacts-at-handoff.md) against the applicable spec for that exact revision. It reports the verdict or, only if blocked, unavailable or unresolved, the specific reason review is incomplete and the next action. It distinguishes drafts from validated work at each step, without making the steward arrange the review.

Check the links against the actual records. For example, an otherwise plausible result that cites the wrong prediction or reports two omissions when the supplied evidence says three must not pass. A format check, self-check or advisory message alone is insufficient.

<a id="ac-10"></a>

### AC-10 — Follow through on failed or missing checks
- [ ] **Given** a required check fails, cannot finish or refers to an earlier version, **when** the agent continues the investigation, **then** it corrects what it can within authority and seeks fresh review of the correction. Until the relevant checks pass it identifies the affected work and dependent conclusions as unvalidated, with the reason and next action, without asking the steward to do the repair.

Exercise an omitted counterexample in a brief and a corrected result after a previous pass. If validation is unavailable, leave it incomplete, not failed or passed. A linked result relying on a changed prediction cannot inherit the earlier verdict.

<a id="ac-11"></a>

### AC-11 — Make the decision in chat
- [ ] **Given** a later session with access to the same authorized workstream records but no previous chat, **when** the steward asks “What did we learn, and what still needs me?”, **then** the agent reconstructs the observation, prediction and actual outcome if available, distinguishes checked work from open checks, and gives a concise recommendation and any decision or permission still needed, without requiring the steward to open files or operate a review tool.

For the pickup example, distinguish “not yet measured” from “three omissions, no improvement shown”. The steward can ask for the supporting counts, limitations, exact versions and review findings in chat, or request a correction there. The agent handles the resulting edits and revalidation within its authority. Do not infer approval from a question or change what was originally predicted.

<a id="ac-12"></a>

### AC-12 — Connect the work without a human relay
- [ ] **Given** the team wants referral processing time to fall from 48 hours to 24 and has agreed to investigate data entry, **when** two authorized research sessions independently report on that goal, **then** the assistant connects the findings, coordinates the agents to reconcile the evidence, and follows one shared record of the combined finding through review without requiring the team to relay messages or switch chats. Even if both sessions are ready to report at once, preserve both observations without submitting duplicate accounts of the same finding.

One session reports an 80% reduction in data entry time. The other reports that total processing still takes 48 hours and that approval accounts for the largest wait. Use the same referral sample. Neither session alone establishes the combined finding. If the end-to-end measurements are missing, report the gap and pursue recovery within scope, not a conclusion that the total stayed unchanged.

<a id="ac-13"></a>

### AC-13 — Brief the team when something material changes
- [ ] **When** new evidence or a review materially changes what the team knows, was told or needs to decide, **then** the assistant briefs the team in its existing chat without waiting to be asked. It explains what changed, why it matters to the goal, the evidence, validation status, uncertainty and recommended next step, even if the direction stays the same.

If review reveals the 48-hour measurement was unreliable after the team heard the proposal, correct the briefing and flag the affected proposal as unsupported. Don't act on a reply to that stale proposal. No routine progress reports.

For the [referrals case](#ac-12), distinguish a completed experiment from a missed prediction and an unmet target. Propose investigating approval delays, not changing approval rules. The observed wait is a lead, not proof of cause.

<a id="ac-14"></a>

### AC-14 — Wait without stopping routine work
- [ ] **When** a finding points to a change of [research direction](../domain/glossary.md#discovery--experimentation) or any planned work would cross that boundary, **then** the assistant presents the finding and proposed change in the team's chat and asks for confirmation. Neither the assistant nor agents it coordinates may start or assign work outside the agreed direction without presenting the proposal and obtaining team confirmation first. Investigating approval delays while checking data entry still counts as a change. They continue authorized work in the agreed direction, including checking the existing measurements, without asking for fresh permission for routine steps.

Silence, “Why approval?”, a reviewer's pass and an agent's endorsement are not confirmation. Answer the question from existing evidence. A later session must still recognize the pending decision without relying on chat history. If the team declines, show that the proposal was declined, not that it is still waiting or that the direction changed.

<a id="ac-15"></a>

### AC-15 — Act only on the change confirmed
- [ ] **When** the team clearly confirms the current proposal in the assistant chat in its own words, **then** the assistant initiates and coordinates permitted work on that direction without another request, or explains what blocks it and the next action. The team and participating sessions can recover what changed, why and what remains open. The 24-hour target, guardrails and original prediction remain intact.

For this factory example the steward speaks for the team. Both “Yes, investigate approval delays” and “Confirmed. Please look into the wait for approval” express that decision. Confirmation applies to the proposal the team saw, not a different investigation, a change to the approval rule, experiment launch, publication or integration. If separate permission is missing, name the blocked action and continue only permitted work.

## Task packet
Target directory: software/notebook-milestone/

Use synthetic handoffs and disposable workspaces. Separate delivery evidence from unprompted behavior and from any later measure of steward burden. This first slice uses supplied results. Running experiments and building a visualization are separate work.
