# Teach the agent to find the missing piece before it writes code

28 December 2026 · Local synthesis of six SCB notes. [Proposed transfer test](../experiments/teach-construction-before-code.md). Not a factory rule.

A worker finishes and the grader returns 0/2. The next task can start with that exact graded code if the operational checks allow it. Another worker times out and its code scores 2/2. The score is worth keeping, but that run stops. Asking “Did it pass?” did not tell us which action to take.

The [earlier counterexample proposal](2026-12-14-properties-and-counterexamples.md#ask-the-expert-where-the-rule-breaks) suggested changing one fact to find the boundary of a rule. For discovery I would first hold the 2/2 grade fixed and change only whether the worker finished. Then hold completion fixed and change the score. The two decisions that looked like one become easier to discuss.

## A short exercise to try before implementation

> Pick one consequential action. Begin with a case the person says is allowed. What must the next actor receive, and what must stay behind? Work back to who can establish each necessary fact, for exactly which work. Ask who can still stop the action and what could change between the decision and its use.
>
> Change one fact at a time. Find something that looks sufficient but isn't, and something that looks disqualifying but isn't. Ask the person about the contrast most likely to change the action. Keep unknowns as questions. Don't invent a restriction to make a design easier.
>
> Leave the next builder the agreed distinction, a pair of examples and what someone outside the implementation could observe. Mark which fact a model could require and which still needs evidence from the world.

For SCB, the grader can attest to a verdict. That doesn't make it the authority to launch another worker. The observable is not just the recorded grade: did a second launch happen, which bytes arrived, and was anything else included? If the grade is for a different attempt with the same score, what would distinguish them?

## Why these prompts, and where they failed

These are interpretations of the local studies below, not a rerun or a claim that the exercise produced their results.

- **Identity and observation.** Exchanging two attempt times preserves their total. Revised analyzer checks rejected 11 of 11 selected mistakes, up from 3. In a different study, a wrong displayed time passed 126 scenarios until the checks looked at the second checkpoint's attempt as well as its total. Vary what is observed, not only the inputs.
- **Evidence and permission.** Giving only a normal grade a next source kept a diagnostic grade from fitting that use in both typed designs. Effect prevented no additional shared mistake in that slice. A required return value stopped two silent omissions; a private field also stopped a lookalike. But the issuer could omit both source checks and its completed record and still return a receipt. The synthetic run reported success. An issuer needs independent checks too.
- **Exclusion and legitimate exceptions.** A feedback file traveled with the source undetected until the tests checked the directory contents. The improved assertion noticed it after the simulated launch, not before. Conversely, refusing all 0/2 submissions would wrongly block valid continuations.
- **Discovery is not retrospective explanation.** Adding a construction prompt to contrasting examples did not consistently elicit more distinctions. The question about code edited after grading appeared on opposite sides of the two model pairs. One answer exceeded the length limit. Only one of the four initial readers explicitly asked about a passing diagnosis. Two new readers prompted to think about refusal both raised unwanted context; that prompt was written after we saw the miss. None of the six asked about an independent operational stop after success.

Time and reuse remain questions, not inferred requirements. Can a fact go stale? Can the same evidence legitimately support two uses? Rechecking something and spending it twice need not mean the same thing. We have not shown that modeling either improves this controller.

## Where to pick up the investigation

The six source drafts are in separate local study worktrees, not on `main`. Under `notebook/entries/` their filenames begin `2026-12-28-scb-`. The private suite-audit journal identifies the corresponding studies and evidence. Keep the reference at `bfdc560` distinct from later experiments.

| Filename ending | What to recover |
| --- | --- |
| `analysis-baseline.md` | Recorded outcome, solve credit and limits of attribution |
| `final-code.md` | The operator's correction and why future retry preferences do not describe current behavior |
| `analysis-discrimination.md` | Matched incorrect versions and the healthy reference |
| `time-layers.md` | Overlap between checks and the separate challenge after review |
| `checkpoint-construction.md` | Compiler witnesses, Effect's error channel and the feedback escape |
| `receipt-discovery.md` | What the receipt protects, the public-field control and the question pilot |

Next, test the exercise on a workflow the readers haven't studied. Count missed permissions as well as mistaken permissions. If an agent can recite the questions but a fresh builder still guesses on unseen cases, we haven't taught the skill. The [regeneration question](2026-12-14-stories-as-deltas.md#still-open) stays open: none of these studies demonstrated that the surviving knowledge suffices to rebuild the software.
