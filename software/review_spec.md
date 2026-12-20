# Reviewing changes to `software/`

**Minimum bar:** The next person or agent can understand the behavior, make a likely change safely, and check the result. Use this spec for code, tests, configuration, and documentation. Use the story or artifact’s own spec for behavior requirements.

For a diff review, focus on the change. For a directory review without a diff, identify the distinct behaviors in the directory and its subdirectories, then trace each from its entry point to its observable result. Follow related files when needed to understand or check a behavior; that does not put those files’ other behaviors in scope.

| Lens | Ask |
| --- | --- |
| Understand it | Can I explain the behavior from the names and structure? Can I tell apart concepts that follow different rules? If the names or structure obscure the behavior, ask for clearer code. |
| Change it | For a likely change, can I find the decision to edit and tell what else it affects, without guessing or keeping unrelated pieces in sync? |
| Check it | What plausible mistake would matter here, and what would reveal it? Use evidence that fits: a test that would fail for the wrong behavior, a command with an expected result, or a walkthrough of changed instructions. |

**When to ask for a revision:** Point to a location and show a plausible, consequential mistake a maintainer could make or fail to detect. Don’t score the lenses or require a finding for each one.

**Review for sufficiency, not exhaustiveness.** Read the artifact as a whole. A general rule need not enumerate every case it covers. Before asking for more detail, show how someone following the existing instructions in good faith could still make the mistake.

**Distinguish defects from additional safeguards.** Explain how the mistake could occur despite existing controls under the agreed operating conditions. If the concern depends on a stronger threat model or a higher level of assurance than the requirements call for, exclude it from the verdict and findings. You may raise it separately if a suitable channel exists.

**Describe the required outcome.** State what would demonstrate that the problem is fixed. You may suggest a solution, but require a particular mechanism only if the governing requirements prescribe it or you can show why alternatives cannot meet them.

**Consider the cost of the correction.** Ask for the smallest change that resolves the problem without unnecessary complexity, repetition or maintenance burden. A preference between equally clear alternatives or an opportunity for polish is not a reason to fail the review.

**Example:** In the artifact-review repair loop, `initial` and `files` both hold snapshots. One must stay fixed for the request; the other advances after each round. A useful finding is “I can’t tell which baseline to update; advancing the request baseline could hide a same-request spec change.” Ask that the two lifetimes be clear. Preferring `baseline` over `snapshot` once both lifetimes are clear is not a reason to send it back.

A completed review returns **PASSED** against this spec with no revision feedback, or **FAILED** with one or more actionable findings. For each finding cite the requirement, locate the observed mismatch, and state what must change. If a missing input or unresolved question prevents a verdict, identify it instead of passing or failing the change. Review story behavior separately.

Sources: [CUPID properties](https://cupid.dev/) for the reader’s perspective; [Google’s code review standard](https://google.github.io/eng-practices/review/reviewer/standard.html) for distinguishing necessary revisions from polish.
