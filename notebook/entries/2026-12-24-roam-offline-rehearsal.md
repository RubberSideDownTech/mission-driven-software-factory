# What did a successful restart and a green test miss?

2026-12-24 · [Local checks and predictions](../experiments/roam-cloud-factory.md#local-checks-before-spending-credits-december-24) · [Earlier browser setup](2026-12-24-roam-cloud-trial.md) · [Remote worker recovery](2026-12-24-roam-worker-recovery.md)

**Check access as well as data after restoring a controller. Check the Git index as well as the tests after replacing a worker.** We could rehearse both checks locally without credentials for a cloud account. Neither establishes recovery after a cloud failure.

## The boundary on this run

The operator had not revoked the temporary worker key. We had stopped the process that held it and kept no local copy. That ended our access, not the authority of a key that might still exist elsewhere. The hosted Daytona MCP again returned `NOT_FOUND` on a read-only listing. We could not verify the live inventory. No Daytona resources were provisioned in these checks.

Keep the [controller-only condition](../experiments/roam-cloud-factory.md#controller-only-setup-amendment-december-24): confirm the old worker access has expired or been revoked, then check inventory, credits and access before reusing the project. Do not put the project key in the controller to get past the bootstrap problem.

## One permitted name and one retained browser sign-in

Could we configure a preview host before connecting a model? A fresh local Roam 1.11.0 opened on model onboarding. The menu we had detected in the DOM was not visible there. In the signed-in browser, opening the [Coding app](https://github.com/earendil-works/pi/blob/v1.11.0/apps/roam/docs/apps.md) with `/?app=pi.coding.app` exposed Settings → Public address. No model sign-in was needed to add a name.

We used the same restricted local Playwright setup as before, with a disposable owner. Only the HTTP Host header differed within each pair of requests to the same loopback home page.

| Controller state | Selected name | Other test name |
| --- | ---: | ---: |
| Clean instance | 403 | 403 |
| After registering only the selected name | 200 | 403 |
| After replacement from stopped state | 200 | 403 |

The host prediction held. The HTTP status concerns the home page, not access to session data. We stopped the synthetic instance, copied its `--dir` directory, removed the original and started Roam from the copy at the same address. The original browser context still appeared signed in: a new page showed the Settings button and received WebSocket frames without a new sign-in. A fresh context showed sign-in and no observed WebSocket. In the first attempt a diagnostic then tried to inspect a closed tab. We removed that diagnostic and repeated the check successfully from clean state.

**Implication:** do not assume replacement logs out old devices. Check which sign-ins should still work and confirm obsolete access is refused. This was a cold directory copy on the same host with the same browser origin. It did not exercise a different origin, live preview forwarding, [Roam backup](https://github.com/earendil-works/pi/blob/v1.11.0/apps/roam/plugins/backup/README.md), recovery of a [vault key](https://github.com/earendil-works/pi/blob/v1.11.0/apps/roam/plugins/secrets/README.md), or a real task.

## One correct result, two different states

The [first worker pair](2026-12-24-roam-worker-recovery.md) restored an unstaged edit against known starting files. Here two local synthetic repositories each had a commit, staged and unstaged edits to the same tracked file, one required untracked input and one deliberately excluded untracked marker. With Git 2.56.1 and Node 26.15.1, an invoice module consumed the catalog module's output. The fixed calculation was `(3 × 6 + 1) × 2 + 6 + 1 = 45`. We recorded each source state and removed both repositories before restoring.

Both alternatives used the same Git bundles of committed history and the same allowlisted inputs. The first harness attempt passed a trailing newline with the revision to Git and failed before a comparison. We trimmed it and rebuilt the fixture.

| Restore per repository | Integration result | Index and diffs versus original |
| --- | ---: | --- |
| Apply one working-tree patch against HEAD | 45 | Both repositories differed |
| Apply the staged patch with `git apply --index`, then the unstaged patch | 45 | Both matched |

In both alternatives commit IDs, working file contents and selected inputs matched. Only the selected input appeared in each untracked list. Only the split restore matched the original `git ls-files --stage`, cached diff and working diff in both repositories. The prediction held: **the combined patch lost staging intent without breaking the program**. Try the split form on a remote replacement next. This fixture did not cover ignored files, conflicts, submodules, secrets in history or running services. Don't bundle an unscreened customer history.

## Which authority should survive a worker change?

We compared [MCP tool discovery](https://www.daytona.com/docs/mcp#limit-the-server-to-one-sandbox) with the official Daytona CLI 2.19.0, the same fake key and a loopback service. A harness error waiting for the wrong event caused timeouts. A fixture returning only not-found responses then failed sandbox initialization. With synthetic current-key and sandbox responses, we saw:

| Connection in order | Tools | Explicit sandbox target argument |
| --- | ---: | ---: |
| Project, `--no-api` | 14 | 12 tools |
| `--sandbox` with one fake ID | 11 | None |
| Project, `--no-api` again | 14 | 12 tools |

Create, delete and list disappeared and then returned, as predicted. We invoked no sandbox tools in this comparison. **Filtering changes what a client sees, not what its credential authorizes.** No provider refusal was tested.

Daytona documents a different option: a [sandbox MCP endpoint](https://www.daytona.com/docs/mcp#create-a-sandbox-mcp-endpoint) issued for just one running sandbox. It lasts at most an hour, cannot be refreshed and cannot start or resume the machine. Its credential is in headers that [Roam 1.11.0's MCP file format](https://github.com/earendil-works/pi/blob/v1.11.0/apps/roam/plugins/mcp/README.md) does not accept. A general [sandbox access token](https://www.daytona.com/docs/operations#create-an-access-token) is a separate mechanism. Its listed grants include stopping or pausing, not provisioning a replacement.

For unattended work, test a trusted provisioner outside the controller and workers. It should hold [project authority](https://www.daytona.com/docs/api-keys), verify placement and network policy, then mediate access to one assigned worker without revealing credentials to the agent. Test positive and negative cases, expiry during a task and recovery without duplicate creation. That design is not deployed. The previous desktop launcher is not an always-on provisioner.

**Evidence:** the private December 24 Roam session retains the Playwright checks, Git comparison output, CLI tool lists and setup errors. The test instances and Git fixtures were disposable; the summaries do not preserve a restorable system. The next cloud step is a harmless private preview and an observed host name, not loading credentials or customer work.
