---
description: Review the specified directory and list proposed changes
argument-hint: "<directory>"
---
Target directory: `$1`. If the argument is missing or does not name an existing directory, ask for a directory and stop. Do not infer a target.

Review the target using `software/review_spec.md`.

Return the verdict against that spec. For PASSED, give no revision feedback. For FAILED, list the applicable requirement, observed mismatch and needed change for each finding, most consequential first. If the review cannot complete, identify the blocker without issuing a verdict.

Wait for my go-ahead before editing.
