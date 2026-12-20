# Run one SCB problem

Use `scb` to run one SlopCodeBench problem with `plain-doer`. Inspect the retained attempts and grades.

In the devcontainer, start at the repository root:

```sh
export PATH="$PWD/software/scb-problem:$PWD/software/node_modules/.bin:$PATH"
scb --help
scb run --help
scb analyze --help
```

Help needs no credentials. See [local tests and setup](fixtures/testing.md). Each subcommand describes its own prerequisites, inputs, effects and exit status.

| Command | Purpose |
| --- | --- |
| `scb problems` | List problems and checkpoint counts from the pinned external catalog. |
| `scb implement` | Give one checkpoint and starting source to a selected [launcher](../available-assembly-lines/plain-doer/README.md). May start paid workers. |
| `scb evaluate` | Grade supplied source in a pre-isolated offline environment. |
| `scb run` | Carry source through one problem and retain attempts and grades. |
| `scb analyze` | Reconstruct a [report](../scb-analysis/README.md) from a retained v1 package. |

## Before live work

Read the [commissioning brief](../../notebook/experiments/commission-scb-lab.md). Provision the pinned tools and catalog separately. Get budget approval, isolate workers and restrict credentials. Confirm worker disposal before relaunching. Running the controller outside the sandbox requires a trusted external grader as described in `scb run --help`. Never execute a generated submission in the development workspace.

Use a private directory outside the checkout for inputs and outputs.

Before sharing any result publicly, follow [DR-0007](../../decisions/0007-review-public-changes-before-integration.md). For comparisons, also follow the [SCB reporting guidance](../../notebook/experiments/commission-scb-lab.md#before-a-full-baseline).
