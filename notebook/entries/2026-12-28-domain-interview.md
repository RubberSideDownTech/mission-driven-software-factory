# Can an expert change the question as well as the answer?

2026-12-28 · One operator tried a Pi Roam interview about grading and then deployment. **The most useful answer in each case was missing from the choices.** That’s my interpretation of a guided walkthrough, not a comparison of interview methods.

The [shared report](2026-12-24-building-through-use.md) let the operator point to a checkpoint. This time we wanted the operator to say what should happen there, without having to write a specification.

## Two ways our questions were wrong

**We left out an action.** We tried the [failed submission versus missing verdict](2026-12-14-properties-and-counterexamples.md) example. The operator could see the gallery but needed chat instructions to use it. We replaced the gallery as the starting point with one decision at a time. The operator completed the exercise and corrected our vocabulary: a checkpoint is not a round of the interview.

In both examples the builder had finished checkpoint 1. When the grader returned a valid zero, the operator wanted to start checkpoint 2. When the grader timed out without a verdict, our choices were to continue or stop. The operator proposed a third option in conversation: grade the **same submission** again. We added it and a write-in field. Follow-ups established a preference for automatic regrading within the run’s limits, stopping after three grading attempts in total if all timed out. That is not three attempts to write the code. It’s a proposed change, not the [existing story’s response to a missing verdict](../../stories/evaluate-one-scb-problem-with-fabro-a78ab8d1-935f-4157-8f1a-e9b2b096e3e4.md#ac-7).

**We assumed the wrong starting point.** We asked when to sign in to deploy a factory. The operator suggested relying on the existing laptop sign-in. We asked whether the agent could then start a deployment while the operator was away. Rather than choose how much authority to delegate, the operator wrote in a different question: why require an agent to deploy at all? We changed the example: the model provider is offline. Should deployment still work? The operator chose a direct command to submit the request to a protected pipeline and check status without an agent. Troubleshooting could still involve one. How to authenticate the operator remained open. No interview answer authorized deployment.

## Did the interview finish?

The operator valued building up to a rule and seeing the next question respond to the last answer. An agent revised the widgets between turns. We didn’t measure latency or test an autonomous interviewer. The same person had already received coaching, so completion doesn’t show that a new user could start unaided.

A selection arrived twice. We don’t know why. **Later**, inspecting the saved HTML revealed a separate mistake: both closing summaries had been appended to documents that still contained the previous question and submit control. We replaced each with a single summary and checked the stored source for remaining controls. We didn’t verify what the operator saw or test a submission from an older version.

For authorized inspection, compare the December 28 private Roam widgets *Factory studies* (versions 1–4), *SCB · Regrading the same submission* (1–4) and *First deployment · One operator request* (1–5) with the corresponding operator feedback. The repository alone cannot replay the interaction.

## What to reuse

Keep the [existing interview practice](../../.pi/skills/grill-with-docs/SKILL.md): follow a concrete case, ask one consequential question, then play back the emerging rule for correction. Let the expert reject the premise. Show what was settled, what remains open and whether anything started. Defer the visual map until we know which records people need to explore.

Next time, give a fresh operator a different case without chat instructions. Can they introduce an unlisted alternative and see it change the next question? If not, fix the interview. Separately, reopen a completed question and try an old answer. If the answer can advance the work twice, the fix belongs in the software that accepts answers, not in better instructions to the interviewer.
