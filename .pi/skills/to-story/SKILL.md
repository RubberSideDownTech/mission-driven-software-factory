---
name: to-story
description: When asked to turn agreed behavior into a local story, draft one Proposed story and update the supporting repository knowledge from the discussion. Not for implementation or publishing issues.
---

Read the full current working-tree stories/story_spec.md before drafting. It governs the story and its review; do not substitute an upstream issue template. If it is unavailable, stop rather than guessing the format.

Use the conversation as the source, including corrections, concrete examples and unresolved choices. No prior skill invocation is required. If the discussion is missing, ask for it. If there are multiple independently useful outcomes and no chosen slice, name the choices and ask which to draft. Do not repeat questions already answered.

The request to draft authorizes supporting edits without a separate permission step. Before writing the story, compare the discussion (including any discovery playback) with the current glossary, references, decisions and related stories. Read the governing specs. Make the justified edits, not just a list of recommendations:

- Update domain/glossary.md for new or changed shared meanings and domain/references.md for ideas actually adopted from external sources. Follow each artifact’s spec for required links.
- Follow decisions/decision_spec.md for lasting choices. Draft an amendment to the same record when understanding changes, or a new record for an independent choice. Keep hypotheses distinct from commitments. Leave integration into main to explicit human approval.
- Reconcile affected Proposed stories and link dependencies to the criteria that supply them. Overlap alone is not rejection. Record rejection only when the human decided it, preserving history.

Leave unrelated files alone. Don't turn suggestions into agreed behavior. Surface conflicts with human-only artifacts or frozen criteria instead of editing them. Leave spec changes for a separate task with the human; never weaken a rule to pass review.

Write one new Proposed story under stories/ using the spec's identity and format rules. Translate the agreed examples into observable acceptance criteria. Put a consequential undecided case under its affected criterion rather than settling it for the expert. Don't implement the story or publish it externally.

Walk through the draft as its user, then follow the spec's fresh-review handoff against the agreed intent and current contract. Correct known mismatches and re-review the revision. Report the path, remaining human choices and whether independent review actually ran; if unavailable, mark review pending rather than claiming validation. Include supporting edits in the handoff. Let automatic artifact review assess changed files when the turn settles; don't claim results before they arrive. Correct reported mismatches against the unchanged specs and resubmit for review. An incomplete review is not a failed artifact. Surface spec gaps for human resolution. Final approval stays with the human.
