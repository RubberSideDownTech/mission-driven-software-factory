# What can we borrow between an agreed story and a pull request?

31 December 2026 · For work that already starts with a story and ends with a pull request (PR), could we reuse part of an existing factory? We read two projects’ documentation and examples. We didn’t run either system or evaluate a client repository.

## OpenFactory: what needs a person?

Agently’s OpenFactory puts [roles and workflows in plain files](https://github.com/AgentlyLabs/OpenFactory/blob/b095c071853f9243e12522aeea59c9319e8de96d/docs/factory.md?plain=1#L1-L14). Its [`needs` view](https://github.com/AgentlyLabs/OpenFactory/blob/b095c071853f9243e12522aeea59c9319e8de96d/docs/run.md?plain=1#L217-L238) gathers work across projects and distinguishes a question, an approval and a stuck step. A missing test result and a decision to release might both stop work. We’d want the factory to recover the result when it can, leaving the person to decide about the release.

[Agently’s small setup comparison](https://github.com/AgentlyLabs/OpenFactory/blob/b095c071853f9243e12522aeea59c9319e8de96d/docs/measurements.md?plain=1#L26-L55) is a caution about counting reviews. In the version 1.0.0 exercise, a second agent reviewed Claude Code’s work in all six sessions with setup and none of six without it. All twelve results worked. Total time was 571 versus 150 seconds. Setup also changed how the app was checked, so we can’t attribute the extra time to review alone. Codex got no second reviews in either group; its setup omitted the instruction. The exercise didn’t test PRs, CI or merging, or measure human time saved.

## Devfire: did the handoff happen?

Devfire’s [GitHub intake](https://github.com/devfire/factory/blob/fcb4519b031a71713ff9982e5e491e657cf61a09/README.md?plain=1#L335-L365) can return HTTP 200 for an ignored issue event. Look for the intended work item, not just a successful response.

The example asks a reviewer to [compare the plan with the exact workflow revision and verification commands](https://github.com/devfire/factory/blob/fcb4519b031a71713ff9982e5e491e657cf61a09/examples/plan-review-implement.yaml#L76-L101). It [limits automatic plan revisions](https://github.com/devfire/factory/blob/fcb4519b031a71713ff9982e5e491e657cf61a09/examples/plan-review-implement.yaml#L168-L271) and sends unresolved objections to a person. But it goes from implementation to publication without a separate review of the resulting code. Plan approval is not [independent validation](../../decisions/0002-validate-artifacts-at-handoff.md) of that change.

The example marks publication as requiring reconciliation. If the reply goes missing, [check the actual PR and its revision](2026-12-29-workflow-signals.md) before trying again.

Devfire describes [repository spending limits and sandboxed workers](https://github.com/devfire/factory/blob/fcb4519b031a71713ff9982e5e491e657cf61a09/README.md?plain=1#L36-L45). OpenFactory [says it doesn’t enforce staying in the project folder](https://github.com/AgentlyLabs/OpenFactory/blob/b095c071853f9243e12522aeea59c9319e8de96d/docs/run.md?plain=1#L311-L315). Neither account establishes [isolation for our clients](2026-12-29-repository-discovery.md). Check those boundaries and the applicable terms, including [Devfire’s custom license](https://github.com/devfire/factory/blob/fcb4519b031a71713ff9982e5e491e657cf61a09/LICENSE), before considering reuse. First find out [where people actually spend time](2026-12-31-client-handoffs.md).
