# What could an agent still use in a Private workspace?

2026-12-27 · A shared controller would let one authorized operator compare work across clients. Does keeping each client’s SSH machine in its own workspace give the agents only their assigned machines? **No. Roam’s machine rule still granted both agents Work on the controller.**

Roam’s [session search](https://github.com/earendil-works/pi/blob/v1.11.0/apps/roam/plugins/search/README.md) lets a person search messages across sessions they can read. The agent’s history search covers its own conversation. That’s useful for spotting patterns where shared storage is permitted. It isn’t full trace search or a reason to give every agent access to every checkout.

## What the machine rule allowed

In an exploratory check with Pi Roam 1.11.0’s offline `kindServer`, we made two Private sibling test places, A and B. Each had an SSH host and a child place with its own agent as Editor. Global supplied another SSH host and This device (the controller). We read each agent’s grants with `Gives` and passed the answer for each machine to [checkMachine](https://github.com/earendil-works/pi/blob/v1.11.0/apps/roam/plugins/environments/contract.server.ts).

| Change | Machines allowed for A | Machines allowed for B |
| --- | --- | --- |
| Private places, default inheritance | A, global SSH, controller | B, global SSH, controller |
| Disable This device at A | A, global SSH | B, global SSH, controller |
| Disable both global machines at both clients | A only | B only |

Neither agent received a grant for the sibling’s host. Changing A’s agent to Viewer still allowed A’s host. In the initial setup a human Viewer had read access to A’s host but the check denied execution. Restoring the agent to Editor and setting its role on A’s host to None denied it that host. The [machine rules](https://github.com/earendil-works/pi/blob/v1.11.0/apps/roam/plugins/environments/README.md) give agents Work starting at Viewer.

These were real permission checks on synthetic places with stub machine implementations. No Coding project, SSH connection or network boundary was tested. Disabling This device for tools does not relocate the [session process](https://github.com/earendil-works/pi/blob/v1.11.0/apps/roam/plugins/runner/README.md).

## A second way to get a misleading pass

The working idea is that a client confirms the meaning of a domain rule and the factory encodes it without weakening its engineering minimum. What if the minimum never reaches the check? On December 26 we passed the string `deploy` to the bundled [example evaluator](https://github.com/earendil-works/pi/blob/v1.11.0/apps/roam/docs/recipes/rc-approvals/rules.ts), not a shell. With `ask deploy` as the factory rule, the results for a single additional rule were **ask** for `allow deploy`, **deny** for `deny deploy` and one **ask** verdict for `ask deploy`. Two matching rules didn’t demonstrate two independent approvals. Omitting the factory rule and passing only `allow deploy` gave **allow**. We varied the inputs to `decide`, not a live configuration.

Combining the supplied rules and ensuring the required ones are present are separate jobs. In the [controller rehearsal](2026-12-24-roam-authority.md), check the **whole set of allowed machines** and whether work stops when a required rule is absent. Check who can undo either restriction. A correct list still needs an [independent containment check](../../decisions/0006-contain-agent-execution-through-infrastructure.md) before entrusting the setup with client data.

For authorized replay, the December 27 private machine-grants fixture and results retain the setup and matrix. For the rule check, parse each line separately with `parseRules` and call `decide` with the resulting list and the same string.
