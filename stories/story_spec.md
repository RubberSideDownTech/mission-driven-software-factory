# Write a story an implementer can act on

A story records what the human wants the software to do. A reviewer who knows the agreed intent should be able to reject a plausible wrong implementation using the acceptance criteria (ACs) alone. Use feedback after delivery to judge whether the change helped the user.

## Work with the domain expert

Start with the request, the person doing the work, and one useful outcome. Read the relevant glossary, existing behavior and earlier decisions before asking for facts. Use the expert’s terms. Don’t start with a questionnaire.

When a phrase has two plausible readings, show the smallest case where they lead to different behavior. Ask which outcome the expert needs. Consider both a completed action with an unwelcome result and an action that never completes. Would the person know what happened or what they can do next? For a handoff, work backwards from a decision the recipient must make: what must be captured during the work, at what detail, and what must remain retrievable afterward? If normal operation might produce only a summary, settle whether that suffices or whether detail must be collected from the start. Don’t assume every handoff needs detailed logs. Skip the question if either implementation serves the same need. Carry answers forward; don’t ask for them again. If the expert hasn’t decided a case that changes the verdict, name it once under the affected AC and keep the story Proposed. Don’t turn that open question into a checkbox or keep rephrasing it. Don’t turn an agent’s recommendation into a requirement.

Ask when drafting and reviewing: **Could an implementation satisfy every AC and still do something the agreed intent rules out?** At a handoff, follow what the recipient can actually access, not just what the sender delivers. A reviewer might receive the right files but still see a previous verdict in a shared workspace. Being able to work without that verdict is not the same as being unable to see it. When the distinction matters, state which is intended; otherwise leave the choice open.

Walk through the draft once as its user. Could you actually take the action using the stated inputs, then tell whether it worked? A promise to document the invocation later isn’t an invocation. Have a fresh reviewer read the draft against the agreed request, decisions and contract below. For a gap, quote the promise and show a wrong result the AC would still allow. If the answer is already known, return the correction to the doer; otherwise return the concrete choice to the human. If there’s no consequential gap, don’t manufacture a question. Don’t escalate merely imaginable failures or improvements. Show why the specific wrong behavior breaks this human’s stated task; otherwise leave the choice to the builder. Re-review the revised story, not the conversation.

## Format

When drafting, title ACs briefly, group cases the reader needs to compare, and number them in reading order. A heading helps navigation; its wording is not the behavioral verdict.

```md
# <observable outcome> — <uuid>
Status: Proposed
Epic: <shared name; omit both Epic and Order for a standalone story>
Order: <positive integer>
Source: <request, observation, issue or experiment brief>

## Outcome
As a <human in their role>, I want <capability>, so that <action, decision or burden removed>.

## Acceptance criteria
<a id="ac-1"></a>

### AC-1 — <short description>
- [ ] **When** <action>, **then** <observable result>.

## Task packet
Target directory: software/<component>/

<!-- Optional: shared inputs, permissions, non-goals or stop rules. -->
```

## Shared writing and review contract

```review-contract
check: story-uuid-match | Use the same UUIDv4 in the story filename and heading.
rule: Identify the originating request or observation in Source. For related stories place Epic and then Order immediately after Status. Order is intended sequence, not approval or a prerequisite; link a needed result to the AC that supplies it.
rule: Name the human beneficiary, not the generating agent. Give a specific benefit beyond restating the capability: what can that person do, decide or stop doing? Do not guarantee a downstream outcome.
rule: Scope one independently useful outcome. Say what could be observed or asked after delivery to learn whether it helped; passing technical checks does not establish benefit.
rule: Give each independently testable promise a distinct AC-n heading and exactly one checkbox. Use When and Then. Add Given first when a starting condition changes the expected result.
rule: State the observable result in Then: a value, state, absence or deliverable the user or consuming system can check, not an internal mechanism or passing test suite.
rule: If two actions look the same now but permit different next steps, distinguish their lasting effect when the request cares. Leave either acceptable when the request leaves the choice open.
rule: Cover the agreed behavior in the ACs, not just in Source, Outcome or the task packet. Use consistent domain terms. Exclude plausible wrong results, including extra effects that violate the agreed intent even when the requested result is delivered. When access matters, distinguish “not required” from “not available.” Don’t require a negative counterpart for every promise. Out of scope means not required, not forbidden. Don’t invent policy or prescribe replaceable implementation details.
rule: When replacing an existing interface, exercise both entrances: what does using the replacement deliver, and what can existing callers or readers still do or no longer do through the former interface? Cover any agreed transition condition. Do not infer retirement or compatibility from silence.
rule: For a new operator-facing CLI, AC-1 defines successful --help without starting the operation: purpose, one concrete supported command line and its required inputs. Agree that command with the operator; don’t just promise that help will show one. Exercise that invocation in the behavior criteria. An existing CLI change need not repeat an unchanged help contract.
rule: Put examples, unresolved decisions and evidence beneath the AC they clarify. Every story needs a task packet with one `Target directory: software/<component>/` line naming the actual primary directory for new or changed software. Supporting files may live elsewhere. Other shared constraints are optional; do not put extra behavioral promises here.
rule: Leave partial or untested criteria unchecked. Under each checked AC link evidence and explain the action, observation and why it meets the promise. Identify the revision for executable checks and distinguish simulated from live results. Review what is reported; don't assume linked evidence was independently inspected.
rule: Use Proposed before implementation, In progress during it, and Complete only with every AC checked and evidenced. If evidence no longer supports a wanted story, uncheck the affected AC and reopen it as In progress.
rule: Use Rejected if the decision is not to pursue the story or accept its implementation. Put Rejection reason immediately below Order (or Status without an epic). Preserve the criteria, judgments and evidence as history, not acceptance.
```

## Identity and handoff

Test the handoff, not just the template. Could a fresh reader reject the wrong behavior using the ACs? For example, if a rule includes the cutoff, try an implementation that excludes equality. A rejection about formatting does not show the reviewer detected the missing boundary. Check that the finding identifies the affected promise and explains the mismatch.

Create `stories/short-outcome-<uuid>.md` with a fresh UUIDv4. While Proposed, update incoming links in the same change if renumbering ACs. Keep explicit `ac-n` anchors so links survive descriptive heading changes. Epic order can change without reopening a story.

Agree the behavior before implementation. At implementation start freeze the ACs and their IDs; update only evidence, checkbox judgments and progress notes, even after reopening. Fix code that misses the promise. For a changed promise, draft a linked story rather than weakening the criterion. Follow the [publication boundary](../decisions/0007-review-public-changes-before-integration.md). Refer to private evidence by a safe identifier, never by copying it into a story.

See [attribution for story writing](../domain/references.md#story-writing--task-packets).
