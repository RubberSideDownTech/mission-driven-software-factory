# Testing the SCB lab

Use the Linux devcontainer. Its creation step installs shared Cucumber and type declarations under `software/`, installs the two component dependencies separately and links the installed Pi package for type checking. In a new worktree repeat the [postCreateCommand](../../../.devcontainer/devcontainer.json) there. No test needs historical runs.

## Local checks

From the repository root, with Node 26, Bun 1.4.5 and Fabro available:

```sh
export PATH="$PWD/software/node_modules/.bin:$PWD/software/scb-problem:$PATH"
scb --help
npm test --prefix software/scb-problem
bun test ./software/scb-analysis ./software/available-assembly-lines/plain-doer ./software/scb-problem/daytona-fixture ./software/daytona-smoke/fixture
for config in $(git ls-files 'software/*/tsconfig.json'); do
  (cd "$(dirname "$config")" && bun check --no-script) || break
done
(cd software/scb-analysis && cucumber-js --require 'tests/*.steps.cjs' tests)
(cd software/scb-problem/cli && cucumber-js --require acceptance/ac-1.steps.cjs acceptance/ac-1.feature)
(cd software/scb-problem/daytona-fixture && cucumber-js --require 'acceptance/*.steps.cjs' acceptance --name 'Validate the scripted')
(cd software/daytona-smoke/fixture && cucumber-js --require 'tests/*.steps.cjs' tests)
```

Analysis reconstructs synthetic trials. The fixture checks validate staging and scripts locally. The [synthetic submission](synthetic-submission.cjs) is checked against [an independent digest](submission-pin.json); review its contents before changing that pin.

## External catalog, controlled launchers

Keep the [official catalog](https://github.com/gabeorlanski/scb-problems) and all test output private. On a connected host prepare a new private bare repository outside the checkout. In an offline test environment use this repository for both variables below. The subset helper uses `SCB_CATALOG_REPO` or fetches on demand. If the pin is missing, provision it before testing.

```sh
export SCB_CATALOG_REPO="$HOME/.factory-traces/scb-catalog"
pin=9cd9ca3a51c3d3e2a99d2488a25baf73a2204451
git init --bare "$SCB_CATALOG_REPO"
git -C "$SCB_CATALOG_REPO" fetch --depth=1 https://github.com/gabeorlanski/scb-problems.git "$pin"
git -C "$SCB_CATALOG_REPO" update-ref refs/heads/pinned "$pin"
export SCB_TEST_CATALOG="$SCB_CATALOG_REPO"
(cd software/scb-problem/cli && cucumber-js --require 'acceptance/ac-{14,17}.steps.cjs' acceptance/ac-14.feature acceptance/ac-17.feature)
(cd software/scb-problem/cli && cucumber-js --require 'acceptance/ac-{3,6,13,18}.steps.cjs' acceptance/ac-3.feature acceptance/ac-6.feature acceptance/ac-13.feature acceptance/ac-18.feature)
```

Keep the full catalog in the test harness and out of agent workspaces. Update [the CLI pin](../cli/problems.ts), fixture helpers and associated contracts together. These controlled tests exercise selection, carry-forward, handoff and failure behavior.

## Restricted checks

For trusted [plain-doer](../../available-assembly-lines/plain-doer/README.md) fixtures, run this from the repository root with the PATH above:

```sh
(cd software/available-assembly-lines/plain-doer && cucumber-js --require '*.steps.cjs' *.feature)
```

The real launcher runs with a private home, an unreachable server address and only the verified fixture as `fabro` on its PATH. The suite calls installed Fabro separately for offline graph validation. Run untrusted changes and generated submissions only in independently isolated environments without workspace credentials.

Do not run grading in an ordinary checkout. The real CLI and Daytona grading scenarios require [isolated pinned tools](../daytona-fixture/RUNTIME.md), a full catalog checkout and appropriate execution guards. Expect a completed grade with all 11 first-checkpoint tests failing. Keep reports private.
