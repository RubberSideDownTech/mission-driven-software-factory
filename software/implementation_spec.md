# Human-guided implementation and independent review

Use the same contract and revision for the doer and reviewer. Aim for correctness now and code the next maintainer can understand, verify and change. [DR-0004](../decisions/0004-establish-an-explicit-behavioral-contract.md) requires agreement on behavior.

## Choose the contract

| Change | Required input |
| --- | --- |
| New or changed behavior | [Story](../stories/story_spec.md) with agreed acceptance criteria (ACs) |
| Repair | Existing promise and regression example |
| Simplification | Behavior to preserve and how to detect a regression |
| Mechanical maintenance | Bounded scope, invariants and applicable checks |

Clarify consequential ambiguity with the human. Use the [glossary](../domain/glossary.md). Identify the baseline before editing. Work in a dedicated worktree under [DR-0007](../decisions/0007-review-public-changes-before-integration.md) and enforce [DR-0006](../decisions/0006-contain-agent-execution-through-infrastructure.md) for all workers, tests and generated code. A worktree is not a sandbox.

## Do and verify

Make the smallest coherent change. Keep factory implementation code comment-free as a local trial. Do not impose that rule on benchmark submissions. Use [architecture](architecture_spec.md), [software review](review_spec.md) and, for story behavior, [acceptance tests](acceptance_test_spec.md). Preserve regression coverage for surviving behavior, including scenarios affected by shared steps or setup.

Run applicable checks including `bun check --no-script` in affected TypeScript components. Distinguish synthetic checks from live execution. Fix failures and resolve missing prerequisites before advancing. For early feedback, [request a software review](artifact-review/guide.md#software-review-on-request).

## Hand off

The doer reports **ready for review**, not done. Give an independent reviewer the baseline and exact candidate (including untracked changes), contract, relevant specs, checks and observed results. For an advisory snapshot only, identify the scope and candidate; no comparison baseline or approval is implied. For agent dispatch use a fresh private session and retain the trace, role, scope, round and revisions privately.

The reviewer assesses the candidate read-only against the agreed behavior, architecture and software review requirements. For each affected AC compare earlier and current acceptance examples; verify the suite still rejects relevant wrong outcomes. A reviewer must explain a defect with the requirement, evidence and necessary correction, not just produce the expected label.

Follow [DR-0002](../decisions/0002-validate-artifacts-at-handoff.md). Missing evidence or an ambiguous contract means incomplete, not failed. After repairs repeat checks and independent assessment on the revised candidate. Do not carry approval across revisions. Report unresolved findings and unavailable reviews. Only report completion when all required checks and reviews pass for the candidate and required traces are accounted for.

## Integrate

Report the candidate identity, scope, checks, verdicts and limits. Follow [DR-0007](../decisions/0007-review-public-changes-before-integration.md) for disclosure and approval.
