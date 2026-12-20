# What must survive a story for us to regenerate behavior?

2026-12-14 · Research note during review of [DR-0004](../../decisions/0004-establish-an-explicit-behavioral-contract.md)

## Question

If two successive stories change the same behavior, can a new implementer tell which promise applies now without reconstructing the backlog? Can a reviewer still tell which promise an earlier build was tested against?

## Observations

I compared the linked documentation as it appeared on December 14. The table records what the projects describe; I didn’t run the tools or pin their revisions.

| Source | What it preserves | What to investigate |
| --- | --- | --- |
| [Phoenix VCS](https://github.com/chad/phoenix#the-pipeline) | Markdown clauses become typed requirements and implementation units. Dependency links identify what may need regeneration. `phoenix bench` describes comparing different generation methods with the same external behavior checks. | Can the mapping miss a behavior that the original prose implies? Test with checks independent of the generated requirements. |
| [Provenance CLI](https://github.com/livecodelife/provenance) and [design](https://github.com/livecodelife/provenance/blob/main/docs/DESIGN.md) | Records keep stable identities across versions. A child pins the parent version it implements. The CLI reports stale dependencies and evidence. The broader design targets selective code regeneration. | Can a Git revision and criterion ID do enough for our first comparison? |
| [Žan Jonke, Everything it takes to regenerate](https://blog.turri.dev/p/everything-it-takes-to-regenerate) | Jonke compares current structured intent with the recorded tree used for the build. In the feeder example, a changed meal rule and new snack rules need work; the unchanged button does not. The build record advances only as tested changes land. | Can we distinguish requested behavior from the last behavior supported by evidence during a partial implementation? |
| [The Recs Files](https://github.com/Trevoke/the-recs-files#the-idea) | The human record keeper approves changes to standing records. Use cases reference individual rules and other records. The project flags a transition to this model; its own realization is agent skills, not an application build. | Can we review a change to a shared rule once and find every affected use case? |
| [Seb Rose, Features are not stories](https://cucumber.io/blog/bdd/user-stories-and-bdd-features-are-not-stories/) | Stories guide delivery; rules and examples remain useful as living feature documentation after the story has served its purpose. | Which parts of a completed story still help someone implement the next revision? |
| [OpenSpec concepts](https://github.com/Fission-AI/OpenSpec/blob/main/docs/concepts.md) | Proposed changes identify added, modified and removed requirements. Archiving merges the changes into current specs. | Can we retain rationale and evidence without maintaining two editable copies of a requirement? |

## Interpretation for the decision review

A change request, the approved behavior and the evidence for a build answer different questions. Freeze the target for each attempt and keep its results tied to that revision. Compare representations by how well a reader can recover all three answers.

The earlier proposal made the story itself the contract. The revised DR-0004 requires an agreed target for each attempt and leaves the permanent format open.

## Small comparison to try later

Use the factory’s artifact review display. Initially a successful automatic review produces a transient notice. A later change replaces those notices with one persistent summary per turn, retaining failure details. An unchanged turn stays silent.

Give fresh builders the same agreed behavior and constraints in two forms: (A) the ordered stories and (B) a current capability description with a proposed edit. Withhold the implementation. Have an independent reviewer use the same prewritten cases for both: all pass, mixed verdicts with unequal counts, and no changes. Check for obsolete notices, duplicate messages, lost findings and incorrect totals. Ask separately which revision the old passing evidence covers. Record wrong behaviors, clarifications, inputs read and effort to maintain each form. Repeat on fresh changes before choosing a format.

**Follow-up · 2026-12-18.** The [story-as-change discussion](2026-12-14-stories-as-deltas.md) narrowed this to two questions for a builder: what should work now, and which promises did the last build demonstrate? A failure to answer the second points to a gap in evidence even when the current requirements are clear.
