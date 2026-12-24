# What survived deleting a Daytona worker?

2026-12-24 · [Trial plan and predictions](../experiments/roam-daytona-v2.md) · [Two setup stops and credential exception](2026-12-24-roam-daytona.md)

**Roam recovered one uncommitted edit after the original worker was gone.** The second worker had the same files and unstaged diff and passed the same tests. We needed the starting files as well as the patch. We did not restore a machine or recover the controller.

## What we tried

The operator entered the temporary project key once for this pair. Earlier launchers tied the key to the trial script, so changing the script meant asking the operator to return. This time a separate background process held the key in memory and ran the official Daytona v2 (`.com`) CLI 2.19.0. The CLI provisioned each worker. Pi Roam in the local devcontainer used the CLI's MCP server for file and command operations, inventory and deletion. No manual worker creation, SSH registration or further login between workers. The controller still needed the local computer. Its OS account could still access the key.

Both ephemeral Linux workers had the planned one core, 4 GiB RAM and 10 GiB disk with matching limits. Both reported Debian 13 on x86-64, Git 2.56.1 and Python 3.12.16. We requested the platform default image; matching tool versions do not prove image identity.

1. **Check before executing.** Both workers met the 20-second policy prediction. The first read on each showed applied revision 1 matching the requested deny-all policy, without exceptions. The reads took 735 and 264 ms respectively, not the total time to enforce the policy. Neither needed a second read. We didn't test live traffic or observe a pending policy become applied.
2. **Show the test catches the defect.** We staged the two synthetic Python files in a fresh Git repository. The empty case passed. With `len(items)`, the assertion that `subtotal([3, 4]) == 7` failed, exit 1. A single MCP edit to `sum(items)` made both cases pass, exit 0. We read both files back and retained the baseline, results and 189-byte unstaged patch outside the guest.
3. **Remove the original.** The delete call reported `deleting`. Active inventory dropped from one to zero. A direct CLI lookup of that ID reported `deleted` before we requested a replacement.
4. **Restore, don't redo the edit.** On a new ID we staged the original two files, ran `git apply --check` and applied the saved patch. Both files and the unstaged diff matched the first read-back exactly. Both tests passed, exit 0. We repeated the deletion checks and confirmed empty active inventory again.

The private December 24 Roam recovery record contains the fixture, policy and lifecycle summaries, test results, files, patch and deletion receipts. The private session also records the order of operations and inventory reads. The launcher stopped, its sockets disappeared and we removed the temporary executable and scripts. Provider-side revocation or expiry of the key remains unverified. The session's MCP registrations still need administrative cleanup.

## Placement changes the budget

We requested [Earth](https://www.daytona.com/docs/regions) twice. The first worker ran in Frankfurt, Germany, and its replacement in Northern Virginia, US. **A replacement can move work across borders.** For a customer with location constraints, require approved placement before sending any data, including on recovery. Check the locations of the controller, model processing and evidence storage separately.

| Provider start to deletion | Seconds | Estimated worker cost |
| --- | ---: | ---: |
| Two earlier setup stops combined | 13.172 | $0.00061 |
| Edit and checkpoint | 31.674 | $0.00146 |
| Replacement and replay | 4.847 | $0.00022 |
| All four workers | 49.694 | $0.00229 |

These are intervals from provider timestamps, **not settled charges**. The successful pair accounted for 36.521 worker-seconds. The first leg included time inspecting results; the second ran in a batch. Neither interval is an estimate of normal development time or a comparison of region speed.

[Billing](https://www.daytona.com/docs/billing) uses the requested region, not the narrower placement returned. For this fixed shape at [on-demand Linux rates](https://www.daytona.com/pricing), the estimate is $0.1658 per running hour × the request multiplier. Applying those rates to the same 176 worker-hours per month:

| Requested placement | Multiplier | Monthly estimate |
| --- | ---: | ---: |
| Earth | 1× | $29.18 |
| United States or Europe | 1.15× | $33.56 |
| Specifically Frankfurt or Northern Virginia 2 | 2× | $58.36 |

The latter two rows are scenarios, not additional runs. This prices the reserved worker, not the existing devcontainer, hosting Roam, builds, retained storage or models.

## What to test next

A two-file checkpoint was enough here because the original baseline was known and only a tracked file changed. An unstaged diff alone would omit new untracked files and changes already staged. Before relying on disposable workspaces, test a synthetic project with two repositories, staged and unstaged changes to the same file, and a required untracked file. Compare the restored index, working files and tests, not just a green test run. Keep credentials and unrelated files out of the checkpoint.

This pair says nothing about [cross-customer denial or controller recovery](../experiments/roam-remote-workspace.md). Keep those as separate gates before introducing customer data.
