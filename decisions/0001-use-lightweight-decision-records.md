# DR-0001: Use lightweight decision records

## Context

Builders and mission contributors need to know what guides their work now. They also need to understand why an earlier choice changed. Keeping every obsolete decision beside current guidance makes readers reconstruct which one applies.

## Decision

Keep one short, living Markdown record in `decisions/` for each consequential choice. Explain the current rationale and trade-offs in the record itself. Borrow [Nygard’s concise format, WHATWG’s distinction between current text and snapshots, and Fowler’s emphasis on reasons for change](../domain/references.md#design--problem-framing).

| What changed? | What to do |
| --- | --- |
| Our understanding of the same choice | Amend the record and keep its number. |
| We made an independent choice | Create a new record with its own number. |
| A choice no longer applies | Remove the record and update current references. |

Use Git to recover previous versions. For a consequential change, explain in the commit what prompted it and why the previous choice no longer fits. Link supporting evidence when available. [DR-0007](0007-review-public-changes-before-integration.md) governs approval.

## Consequences

- Readers can act on one current record without piecing together earlier choices. Authors must spend time explaining each change in Git. If they record only what changed, a future reader may recover the old wording but not why it was abandoned.
- A stable number keeps current guidance easy to cite. The same number can mean different things over time, so historical evidence must also identify the revision it used.
