# Mission Driven Software Factory

How much engineering does it take to turn a rough idea into correct software that people can maintain and change? We want mission-driven organizations to spend less time debating delivery workflows and more time learning whether their work improves outcomes for people.

We are building in public. Drawing on [Lean, Extreme Programming and other traditions](domain/references.md), we ask which practices address the nature of software, which compensate for human limitations, and which new practices become possible with agents. Our goal is a minimal, tested path from idea to production.

## First experiment

Start with [one doer on SlopCodeBench](software/scb-problem/README.md). Before comparing techniques, can an analyst distinguish an incorrect solution from an interrupted run and reconstruct the measurements after workers disappear? See the [lab notebook](notebook/index.md) and [commissioning brief](notebook/experiments/commission-scb-lab.md).

The CLI runs one problem at a time. Live runs need separate infrastructure. We’re commissioning the lab before publishing a baseline or scaling to unattended runs.

## Inspect the work

1. Read the [charter](domain/charter.md), [glossary](domain/glossary.md) and [decisions](decisions/).
2. Copy `.env.example` to `.env` if absent. Leave optional credentials blank. Reopen in the devcontainer. Keep trace and configuration mounts private; never run untrusted code with access to them.
3. From the root, run `software/scb-problem/scb --help`. See [local checks and prerequisites](software/scb-problem/fixtures/testing.md).
4. Follow [DR-0007](decisions/0007-review-public-changes-before-integration.md) before sharing. The devcontainer sets `git config --local core.hooksPath .githooks` on startup, replacing any custom path across linked worktrees. Outside it, run that command with Node and Gitleaks installed. Hooks check staged files and outgoing history; [PR checks](.github/workflows/publication.yml) run **after** disclosure.

We use a [human-guided implementation loop](software/implementation_spec.md). The lab stories use our [experimental story format](stories/story_spec.md) to describe the behavior we want.

[Apache License 2.0](LICENSE)
