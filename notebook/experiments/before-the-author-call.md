# What can we catch between an agreed story and implementation?

28 December 2026 · Local synthetic design exercise. The [teaching proposal](teach-construction-before-code.md) needs a domain owner and an interview. This is a different comparison: start **after** agreement. The [document edit story](../../stories/authorize-document-edits-60acbfaf-d628-4ac3-83f3-c0a1d9ecf871.md) at `d41ebed` already says which batches should reach the author. Can a short lesson help builders express the agreement in an interface and examples before writing the implementation?

## Setup

Freeze a common extract of the outcome and all three ACs, fixed review input, two operation signatures and the ordinary guidance to use contrasting examples and prevent illegal states. Use four fresh, tool-free design readers, one pair per model. Add only the three paragraphs of the [handoff exercise](../entries/2026-12-28-teaching-construction.md#a-short-exercise-to-try-before-implementation) to one reader in each pair. Ask for declarations, four concrete examples and limitations. No implementation, past reviews, evidence links, task packet or answer key. This compares an added prompt, not the complete factory process.

Before dispatch fix models, assignments, prompts, strict compiler probes and seven wrong outcomes. For each response, type check the unchanged declarations with a permitted call first. Then try passing the raw review, ignoring a hold, copying the approval with a substituted draft or findings, changing the original input after the decision and using an approval twice. Require a diagnostic tied to the misuse. A permitted extra field on an opaque token does not prove the payload changed. This is not execution of an author or a claim about running software.

Separately have fresh assessors unaware of assignment match the numbered examples against partial delivery, split calls, a mixed batch leaking through, loss of the hold explanation, a substituted contract, a new call on replay and a refusal based on prose. Demand an input that triggers the error and an observation that reveals it. Keep differences in interpretation. Do not score a missing observation as a product defect.

## Decision

I expect the extra prompt to improve at least one pair's protection against substitution or loss of context. I expect neither prompt to reliably prevent duplicate calls at compile time. A consistent gain without new losses would warrant testing the lesson on another story. A tradeoff or no gain favors testing a direct wrong-use challenge instead of requiring the lesson. If both already do well, avoid a new step unless an independent challenge exposes an important gap.

Stop on containment failure, exposed key or external access. Record invalid responses or unrelated setup errors as inconclusive for the affected measure; keep the practice unchanged and diagnose before proposing any further trial. Do not repair participant answers. Use restricted exports without credentials or network; only type check inert declarations and synthetic consumers (70 seconds per command). No service use by candidates, production changes or publication. Retain prompts, hashes, judgments, diagnostics and observed deviations in the private before-builder study in the suite-audit journal. Report separately.
