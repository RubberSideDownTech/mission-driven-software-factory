# Can Roam recover a remote edit after deleting the sandbox?

December 24, 2026. This is the narrow [Daytona v2 follow-up](../entries/2026-12-24-roam-daytona.md), not the [two-device rehearsal](roam-remote-workspace.md). Decide whether a second machine can continue a small task from an explicit checkpoint without a human creating the machine or adding another SSH host.

**Prediction:** With the official Daytona 2.19.0 CLI provisioning each Linux sandbox, Roam can use the CLI’s local MCP server to fix a failing subtotal test and reconstruct the exact uncommitted change on a fresh sandbox. A missing file, different diff or failed test after restoration counts against recovery. An authenticated inventory read is setup only.

## Bounds

Use the operator-authorized v2 experimental project only, under the [temporary key exception](../entries/2026-12-24-roam-daytona.md#operator-exception-december-24-one-temporary-key). Confirm credit-only operation with the operator before provisioning: at least $0.10 available, no automatic purchases. Stop for unexpected inventory, credentials, uncertain scope or cost. No automatic retries.

Use at most two sequential default-image Linux sandboxes. Request [Earth](https://www.daytona.com/docs/regions) at 1× on demand, no CPU type specified, with guarantees equal to limits: one core, 4 GiB RAM and 10 GiB ephemeral disk. Set automatic deletion after 120 seconds idle or 180 seconds maximum lifetime. Request deletion immediately after each leg, even on failure. No registry imports, secrets, client inputs, package installs, public endpoints or guest network requests.

[Default egress is open](https://www.daytona.com/docs/network-limits). Do not use MCP create: it lacks network policy and hard resource caps. Require the official CLI’s `--block-all` from creation, with no exceptions. Before guest work, check the provider's applied policy, shape and timers. If enforcement is unavailable or ambiguous, delete and stop. Do not weaken the policy to get a result. This is not an adversarial isolation test.

**Cost question:** Is keeping this shape awake between tasks material? At current [Linux rates](https://www.daytona.com/pricing), predict $0.1658 per running hour even at idle (one base-tier core plus four GiB), less than $0.017 for six minutes. Record provider start and deletion timestamps where available and estimate cost for that interval under [per-second billing](https://www.daytona.com/docs/billing). Report missing timestamps or settlement as gaps. A different settled rate for the same billed time and resources would require reconciling the meter before budgeting. Compare active hours with continuous operation at the same rate; this is not a build of the operator's whole devcontainer or a measurement of its required capacity.

## First sandbox, then replacement

1. Check that the project is empty. Create one named sandbox. Record its identity and runtime, and verify Git and Python. A missing dependency is a setup finding.
2. Write the [same Python example](../entries/2026-12-24-roam-daytona.md#what-worked-on-io) through MCP. Stage both files as a Git baseline. With `len(items)`, expect the empty case to pass and the assertion for `[3, 4]` to fail. Change only `len` to `sum`. Expect both cases to pass. Read back the files and inspect the unstaged diff.
3. Retain the baseline, read-back contents, diff and test outcomes in the private controller session, not on the guest alone. Delete the sandbox. Verify its ID in deleted inventory and absence from active inventory before creating another. An acknowledgement alone is not disposal.
4. On a distinct fresh machine, stage the same baseline, apply the saved patch and compare the exact files and unstaged diff. Run the same test. Check for changes in tools or image that limit comparison. Repeat disposal verification.

Stop at the first mismatch and identify the failed step. Unavailable observations or ambiguous deletion are inconclusive: reconcile before any further provisioning. If both legs pass, try a more representative checkpoint next; do not infer recovery of process memory, the Roam server, or arbitrary repositories. Keep timings, tool outputs and resource IDs in the private Roam session for the operator to reconcile with billing. Record the outcome and any deviations in a dated notebook entry without changing this prediction.

## Fresh attempt protocol, December 24

After the [setup stop](../entries/2026-12-24-roam-daytona.md#december-24-the-first-v2-worker-stopped-at-the-network-check), require a deliberate operator restart for a fresh pair. Keep the prediction, fixture, spending and time limits unchanged. Check the requested and applied rules against the documented version 2 format, allowing no destinations, proxies or unknown fields. Require applied status and matching revisions before guest work. Verify deletion with a direct CLI lookup of the exact ID reporting `deleted` plus empty active inventory, rather than relying on a deleted-status search. If either check fails, stop. Report the first attempt separately and count its interval in the overall estimate.

## Readiness amendment, December 24

After [observing a pending policy](../entries/2026-12-24-roam-daytona.md#december-24-running-before-policy-confirmation), keep the fresh attempt protocol and prediction. On operator restart, predict the requested policy will be confirmed within 20 seconds of beginning the policy check. Read at most ten times on the same ID, waiting one second between completed reads. Only continue polling for a valid pending deny-all request at revision 1 with no applied state or error. Require applied revision 1 with the exact rules before guest work. Record statuses and elapsed times. An explicit failure or conflicting rules count against readiness. A pending state at the observation limit blocks work but cannot tell us when the policy would apply. Stop and dispose on any unconfirmed result. Do not repeat the create or extend the worker lifetime.
