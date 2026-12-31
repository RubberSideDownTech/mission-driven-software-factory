# Where does a client story still need a person?

31 December 2026 · We expect some client work to arrive as an existing story with a pull request as the requested output. That gives us a chance to learn [which handoffs are worth automating](2026-12-31-story-to-pr.md) without first changing how the client discovers stories or releases software. These are questions for future authorized work, not client findings.

A fast PR can move work onto the reviewer. Suppose a reviewer sends back a change because the story never said what to do when the consent service is offline. A faster build wouldn’t have answered that question.

## What to notice in the existing workflow

- **Once per repository:** What did a person have to arrange for access, setup and the first trustworthy check? Which steps recur on the next story?
- **During each story:** What was missing when work began? Who had to intervene, for what decision or repair? Did the intended PR arrive with the checked revision?
- **Through review:** What did the reviewer send back? How much human effort went into clarification, checking and rework? What varied by repository, and what repeated?

A [measure worth trying](2026-12-23-factory-learning.md) is **human minutes per independently accepted change**. For a group of comparable stories, add everyone’s hands-on minutes from intake through review, including time spent on failed or stalled attempts. Divide by the number of distinct changes an independent reviewer accepted against the agreed criteria. Count a revised change once. Report one-time setup separately. Show rejected and unresolved work. If effort is unknown or nothing was accepted, report what we know without a ratio. Acceptance alone doesn’t establish merge or mission impact.

## What would change our next decision?

If people repeatedly hunt for decisions, try a short list of what needs them. If handoffs go missing, check intake and delivery first. If reviewers repeatedly uncover missing behavior, improve the examples in the story. If the problem doesn’t recur, leave the workflow alone.

Keep client records private. Carry forward only permitted, non-identifying lessons. A pattern here could suggest a [controlled comparison](../experiments/compose-review-loops.md); it wouldn’t tell us which tool caused a better outcome.
