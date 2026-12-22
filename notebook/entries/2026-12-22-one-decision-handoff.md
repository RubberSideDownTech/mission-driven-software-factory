# Calibration stopped before the DR-0003 repair

2026-12-22 · [One shared requirement, one repair](../experiments/one-decision-handoff.md). We wanted to know whether to use the numbered contract for supervised decision drafts. **No repair was attempted.** Keep the existing workflow while we investigate the first divergence.

## Expected and observed

The first setup check required a pass on a private copy of [DR-0003](../../decisions/0003-try-the-simplest-thing-that-could-work.md) at b6a66d7 with just the phrase about discarding the first implementation removed. The earlier R5 required explaining the gain of each material trade-off. The draft still described learning before investing in infrastructure. The shared facts included the possibility of discarding the first implementation, but the earlier R5 did not expressly require describing a downside.

The fresh reviewer returned **FAILED**. It cited R5 for omitting the downside, R7 for a perceived conflict between conditional grade protection and the supplied facts, and R10 for missing glossary links. These are reported findings, not accepted corrections. For example, the supplied glossary defines Software Factory but has no separate Guardrails entry.

The first stop condition applied. The intact control, changed-contract review, repair and fresh review never ran. This does not establish whether changing R5 works or whether the doer can repair a defect.

## Diagnosis and next action

Two explanations remain open. “Trade-off” may already imply a downside to a reader, and stating the potential loss in the facts may make it appear mandatory. Independently, the evidence packet said grades must retain integrity without the original record's qualification. Neither issue requires changing the live decision.

For the next calibration, use the record's own scope for unrelated facts and check its glossary links. Ask the reviewer to distinguish an explicit requirement from advice, with a citation for any rejection. Establish a passing control before resuming the contrast. Don't discard this observation or treat a rewritten prompt as a repeat of the same trial.

## Evidence

Private set `one-handoff.MZzqGimh`, manifest SHA-256 `856ab016fee2e6c767519eda53a0129d19449d5f694b8c68187b5d22a71f6eff`. One tool-free openai-codex/gpt-6.2-sol call at medium reasoning, 11.987 seconds, 7,918 reported input and 522 output tokens. Dollar cost unknown. No retries.

The reporting script expected text but received a structured explanation. It stopped after saving the response. We parsed the saved result separately, verified normal model completion and the failed verdict, and matched the sent contract and artifact against the frozen files. The display error did not create or erase a verdict. Handle structured explanations before another run.
