# Replaying the deployment reply comparison

This is an isolated [experiment](../../notebook/experiments/deployment-replies.md), not another way to deploy. The shipped [client](../factory-deployment/commands.md) stays unchanged. Run only in a disposable Linux machine without credentials, cloud access, host sockets or shared storage. Supply this revision, Node 26, Bun 1.4.5 and dependencies from both lockfiles (`software/` and this directory). Stage dependencies with `npm ci --ignore-scripts --no-audit --no-fund` in each directory in a separate clean setup step. Use a short temporary path such as `/tmp` for Unix sockets. Keep all output private.

First, from this directory, run `bun check --no-script`. For each build use a new temporary tree. These are internal test helpers: [build.ts](build.ts) copies the client and applies one optional edit, and [evaluate.ts](evaluate.ts) drives the executable against a local socket. It prints observations and a mismatch count. A label of `live` in this test is synthetic data.

```sh
arm=plain
edit=control
root=$(node build.ts "$arm" "$edit") || exit 1
client="$root/software/factory-deployment"
(cd "$client" && bun check --no-script)
```

Use `original`, `plain` and `effect` with `control` first. Keep only runs that pass strict checking and both checks below. For each compiling build run both checks even if one detects the edit:

```sh
(cd "$client" && TMPDIR="$root" node ../node_modules/@cucumber/cucumber/bin/cucumber-js \
  --import command-tests/steps.ts command-tests/commands.feature command-tests/doctor.feature)
node evaluate.ts "$root/factory"
```

The two alternatives share [report.ts](report.ts). They add one operation file ([plain](plain.ts) or [Effect](effect.ts)) to the fresh-checkout copy list. Neither changes the scenario assertions. The generated tree links the existing acceptance dependencies; setting `TMPDIR` puts fresh checkouts under the same dependency root so the Effect arm can resolve its library. No credential or socket setting is needed.

Repeat with one edit per build:

| Edit | What to check |
| --- | --- |
| `submitted` | Can a new submission be returned as running? |
| `references` | Remove the check for references on verified. Does construction still require a nonempty list? |
| `id` | Accept another request’s answer. Does the evaluator notice? |
| `zero` | Print unknown cost as zero. Does a known zero still work? |
| `labels` | Swap target and release while preserving both values. |
| `service` | Omit the exchange argument or service provision. Alternatives only. |
| `failure` | Promise success alone without removing a failure path. Alternatives only. |

For a rejection, verify the diagnostic names the intended mismatch before counting it. For a compiling edit, inspect the failing examples, not just exit codes. A timeout, missing module, unrelated diagnostic or failed fixture is not detection. Retain the build identity, diagnostics and observations privately, then discard the machine and temporary trees.
