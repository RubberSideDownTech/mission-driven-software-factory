# Deterministic Daytona transfer fixture

## Offline preparation

Stage only `transfer.fabro` and `workflow.toml` in a fresh non-Git directory. The graph requests one command stage, `transfer`, with a 15-second timeout and no retries. It writes `output.txt` with exactly `hello` plus LF. The workflow declares the intended `transfer-smoke` configuration: Daytona with blocked networking, no repository clone or run branch, no preservation, and stop on terminal. It has no model stage or host hook.

From this fixture directory, with the pinned Fabro, Bun and Cucumber.js available, run these checks as an unprivileged UID with writable `TMPDIR`, no credentials and no network:

```sh
bun check --no-script
bun test
cucumber-js --require 'tests/*.steps.cjs' 'tests/*.feature'
```

The acceptance test uses `fabro validate --no-upgrade-check` on the staged graph. It executes the graph's command locally and verifies a separate local copy.

## Retrieval after a separately authorized run

Before a live run, verify provider-enforced free-only operation, no overage, no worker secrets, at most two concurrent sandboxes including pending ones, a hard 15-minute lifetime independent of the controller and automatic cleanup. Confirm deletion at the provider after the run.

For an authorized run, verify that the server’s `transfer-smoke` entry blocks networking and meets these safeguards. Select it with `--environment transfer-smoke`; omitting the flag selects the server’s `default`.
After an authorized run, use the pinned CLI's `fabro artifact --help` to find the artifact-listing syntax. List artifacts for the exact recorded run ID. Before copying, confirm that the listing identifies `output.txt` by `relative_path`, with `stage_id` equal to `transfer@1` (the first occurrence of `transfer`) and numeric `retry` equal to `1` (its sole attempt). If that record cannot be confirmed, stop instead of using a default.
With `run_id` set to that recorded ID and `retrieval_dir` set to a fresh local retrieval directory, copy only the confirmed file:
```sh
fabro artifact cp "${run_id}:output.txt" "$retrieval_dir" --stage transfer@1 --retry 1
```
`retry-0001` is the retained directory label, not a value accepted by `--retry`.

From this fixture directory, point the local verifier at the retrieved file:

```sh
SMOKE_OUTPUT=/absolute/path/to/retrieved/output.txt bun -e 'import { verifySmokeOutput } from "./verify-output.ts"; verifySmokeOutput(process.env.SMOKE_OUTPUT);'
```

Exit 0 confirms an exact match. A missing file, a symlink, a non-regular file or different bytes produces an error and a nonzero exit.
