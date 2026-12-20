# Plain doer

The catalog's `task-v1` entry identifies `plain-doer/launch`, relative to the catalog. From the catalog directory, start with `./plain-doer/launch --help`. To run one task, use `./plain-doer/launch /absolute/private/attempt` in an authorized environment. This can start a remote worker and consume budget.

Put one v1 request in `/absolute/private/attempt/request.json`, in a fresh private directory under the caller's exclusive control:

```json
{
  "version": 1,
  "attemptId": "greeting-1",
  "requirements": "input/task.md",
  "assets": "input/assets/",
  "startingFiles": "input/source/"
}
```

Requirements and assets are required; use an empty assets directory if there are no assets. Null or an empty starting tree starts with empty `source/`. The inputs must be disjoint and use ordinary directories and single-link regular files.

The launcher stages only the declared inputs outside the attempt and invokes Fabro from a private non-Git directory. It uploads the staged archive with `fabro sandbox cp`, one bounded chunk at a time. The workflow's seed waits for the upload marker and verifies the complete archive before extracting it into the worker workspace. Requirements land at `.plain-doer/task.md`, assets at their supplied paths under `assets/`, and starting files under `source/`. The command line carries no task data. One doer works without a reviewer, repair loop, prescribed source layout or line-defined host hooks. The final stage packages `source/`.

Read `result.json` for the outcome and relative paths to private evidence and source. The launcher uses `plain-doer-output/` or a fresh `plain-doer-output-*` sibling if the default is occupied or overlaps an input. Missing inputs fail validation. The attempt directory stays local. Keep it and Fabro’s run records private.

After a stop, the launcher collects diagnostic source only from a matching terminal run with a successful final seal. The result keeps the stop status and explains any missing snapshot. Retain worker records alongside the controller’s summary to reconstruct execution.

## Subscription configuration

Provision the dedicated `plain-doer` Daytona environment in the target Fabro server registry before launching. The workflow requests `openai-codex/gpt-6-sol` with `reasoning_effort = "medium"` and no model fallbacks. The launcher reports a missing registration only when MCP returns the exact missing-environment message for the selected ID. For other refusals, check the server response before changing registration or credentials.

The launcher uses `fabro mcp start --no-upgrade-check` over stdio to register only the staged workflow configuration and graph and create one unstarted run titled `Plain doer task`, with no workspace target. It requires an unambiguous `submitted` reply and writes `run-id` in the private evidence directory. Before starting, it inspects the submitted state, run and workflow version IDs, target, model, effort and fallback table. It also requires Daytona, blocked network with an empty allowlist, no injected environment variables, no Fabro tools, MCP servers or hooks, no sandbox preservation, stop on terminal, and cloning disabled. Missing or mismatched settings prevent `fabro start`. After a successful check, the launcher writes `fabro-submitted.json` to the private evidence directory before starting. It records the settings checked before launch. Preparation, inspection and start each run once. Check for an unstarted remote record after a failure.

Use a subscription-only deployment. Before launching, verify that the server blocks paid routes, including defaults and fallbacks. The launcher withholds the local `OPENAI_API_KEY`; the server selects its own credentials.

## Offline diagnostics and checks

For offline inspection, use a **separate** diagnostic attempt. `bun handoff.ts prepare --attempt-dir ./attempt` writes a private rendered graph and configuration for inspection. The helper renders a seed up to 64 KiB encoded, without launching Fabro or publishing a result. `bun handoff.ts record-failure --attempt-dir ./attempt --reason "Worker launch refused"` retains an already reported failure without replacing a result; give it a screened description, not logs or credentials.

Use Bun 1.4.5 with `@types/bun` 1.4.5 and `@types/node` 26.6.12, Node 26 with Cucumber.js 13.3.0, and Fabro `0.423.0-nightly.0` (`526d61b`). Run only trusted fixtures here. The launcher uses a private home, an unreachable server address and a verified test double as the only `fabro` on its PATH. The suite disables telemetry and uses the installed Fabro separately for offline graph validation. Isolate untrusted code separately.
From `software/available-assembly-lines/plain-doer/`:

```sh
bun check --no-script
bun test ./request.test.ts ./snapshot.test.ts
FABRO_TELEMETRY=off fabro validate --no-upgrade-check ./task.fabro
node "$(node -p 'require("node:path").resolve(require("node:path").dirname(require.resolve("@cucumber/cucumber")), "../bin/cucumber.js")')" \
  --require ./ac-1.steps.cjs --require ./ac-2.steps.cjs --require ./ac-3.steps.cjs \
  --require ./ac-4.steps.cjs --require ./ac-5.steps.cjs \
  ./ac-1.feature ./ac-2.feature ./ac-3.feature ./ac-4.feature ./ac-5.feature
```

The [launcher scenarios](ac-1.feature) exercise both upload orders, verify the commit marker before extraction and reject corrupt transfers. The Linux fixture checks raw filename bytes, including names that decode to the same text.

Follow the other scenarios to check [source recovery](ac-2.feature), [stops and diagnostic snapshots](ac-3.feature), [retained evidence](ac-4.feature) and [subscription configuration](ac-5.feature).

## Limits

- Uploads must finish within `PLAIN_DOER_UPLOAD_SECONDS`. See launcher help for the range and default. The worker rejects incomplete or corrupt uploads.
- The sealed source limit is 32 MiB, including base64 encoding, paths and tree metadata. Budget less than 24 MiB of raw content. The snapshot retains file bytes, directories and owner-executable bits. Check seal diagnostics for oversized trees and symbolic links.
- After a controller timeout, check worker status and disposal in Daytona before retrying.
