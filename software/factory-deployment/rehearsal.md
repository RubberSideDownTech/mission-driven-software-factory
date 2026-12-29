# Rehearse a Pi Roam upgrade

Run the [installation story](../../stories/rehearse-roam-856e3b2b-4d35-4bd9-a4d2-fa40364e5078.md) on a disposable Linux host. The [two examples](tests/roam.feature) launch actual Pi Roam servers. They never connect to an existing factory.

## Run

Use an isolated, unprivileged test account with no credentials, forwarded ports, shared homes, client data or host sockets. Use a short private temporary path on a local disk. The test sets a new home per server, not a security boundary. Supply isolation outside the code under test. Do not run from a live controller account.

1. With Node 26.15.1 or later, npm and Bun, prepare the dependencies from the reviewed checkout. From the repository root:

   ```sh
   npm ci --prefix software --ignore-scripts --no-audit --no-fund
   cd software/factory-deployment
   npm ci --ignore-scripts --no-audit --no-fund
   ```

2. Keep loopback available and isolate the test from external services. From that same directory:

   ```sh
   bun check --no-script
   npm test
   ```

   By default Roam picks a free loopback port. For a sandbox with a port allowlist, set `REHEARSAL_PORT` to one unused permitted port. Run serially. No inference provider, cloud account or API token is needed. A successful run prints the observed releases, access checks and two passing scenarios. Any failure, skipped check or missing scenario leaves the pair unverified. Keep test output private.

3. Discard the environment after the run. The suite stops each server and removes its temporary files on normal completion. A killed process may leave private test state behind.

## What changed?

- `server.ts` runs the foreground command from each pinned npm package. It matches the live status to the expected process, port and release. The test redeems the one-time owner link in memory, not through a browser.
- `tests/access.ts` uses the same private WebSocket endpoint twice. Without sign-in it must answer HTTP 401. With sign-in the owner changes the root display setting and writes a unique people-only chat message. No model answers it.
- `upgrade.ts` puts the stopped original aside, copies the entire test volume, restores to another path and runs the original release there. The verifier must succeed and that server must stop cleanly before the candidate can start on the original. The untouched snapshot and restored copy are separate. The blank-store case checks that a new but working factory cannot stand in for the old one.

To try another pair, pin the starting package and the `candidate-roam` npm alias in `package.json`, match the Chord client to the starting version, regenerate and review the lock, then repeat the clean run. Test one pair at a time. A passing run does not select, publish or install a release on any other machine.

This checks one shutdown and upgrade path for synthetic state. Roam stores file-vault keys beside the data directory. Copying them together here is for the disposable fixture only. It does not demonstrate production key recovery, external backups, active assignments, browser routing, cloud isolation or authorization to change an installation. Never run the old release on already migrated data to attempt recovery.
