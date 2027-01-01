# Does a deletion deadline tell us the sandbox is gone?

2026-12-29 · **No.** In the first disposable Google Cloud trial, the VM and its boot disk were both still listed just after the deadline. A check that treats the clock as proof of cleanup would have missed them.

We were testing [the direct CLI’s inventory and deadline checks](../../stories/roam-sandbox-34b1479c-749a-4c3a-85cd-d14bb7d7b65d.md), not measuring typical deletion latency. One temporary sandbox held one VM and one auto-delete boot disk. Google reported the termination action as DELETE. We left the schedule alone. This exploratory run used an operator-approved temporary credential exception and budget alerts, not proof of isolated credentials or a spending cap.

## Could the test catch a wrong answer?

We expected status to compare the requested deadline with the provider’s schedule. While the VM was running, we tried the original expectation, a time one minute earlier and the original again. We changed only the input to the read-only command. The manual check and then the [running scenario](../../software/factory-deployment/sandbox-tests/live.feature) gave match, deadline mismatch, match. The scenario also compared the VM and disk IDs and actual deletion settings before and after. All eight steps passed.

## What happened at expiry?

The fixed deadline was 13:41:31 UTC. Status matched about a minute before it. A check started four seconds after the deadline reported one VM and one disk and warned that resources remained. Separate inventory reads showed the VM stopping and the disk ready. We did not intervene.

A fresh status check started one minute after the deadline found zero VMs and zero disks. At 100 seconds past the deadline the automated expired scenario passed all three steps. It listed VMs and disks separately from invoking status. Both checks use the same provider, so this is a comparison of observations, not independent proof of the cause or precise time of deletion. Exit 3 here means the trial expired, not that a provider call failed.

## What to keep testing

Keep the [two live checks](../../software/factory-deployment/commands.md#check-an-authorized-trial-against-google-cloud-read-only) separate from the 43 scenarios using a substitute. The live checks read an existing authorized trial; they do not provision a new one. Inspect surviving resources rather than assuming every delay will resolve. Check final charges separately.

The private December 29 trial record retains the direct CLI candidate (Git tree `1fc8d3b7`), status observations and results for the live scenarios added in tree `ce5c1e6c`. The runtime and startup script stayed fixed. The next useful observation is inside the guest: did the pinned Roam process actually start as a non-root user, listen only on loopback and retain synthetic state across a restart? We had no private inspection path in this run. A matching VM cannot answer those questions.

## December 29 follow-up: can we tell which process answered?

Before ordering another VM we exercised the [process check](../../software/factory-deployment/sandbox-tests/inspect-roam.sh) against a local Linux installation of Roam 1.11.0. The CLI's general help mentions JSON, but `status --json` gave usage text instead of a status document. We used the ordinary status fields and compared them with the process and socket reported by Linux.

We started the pinned release twice, stopping it between runs, with a temporary home, one shared disposable store, a dynamically assigned loopback port and no workers. On each run the probe accepted the actual non-root PID, version, listener and HTTP 200 response. Substituting the shell's PID while leaving the server running failed the check both times. An HTTP response alone would not have caught that mistake. The private December 29 local probe record retains the launch and comparison.

Review exposed a different false pass: filtering the socket list by the expected port hid listeners on other ports. We simulated a second wildcard listener on another port for the same PID in the socket listing, without opening a network port. The first probe passed. We changed the check to inspect every listening TCP socket for that PID as well as all binds on the expected port. Across two more real local starts the revised probe passed the ordinary case and rejected both the wrong PID and the simulated extra listener.

This was not a VM restart or a check that application state survived. The [guest scenario](../../software/factory-deployment/sandbox-tests/live.feature) also needs a private connection, the provider's instance ID and the enabled systemd unit's main PID. It has not run on the guest yet. The next deployment changes the startup package list and enables VM guest attributes for SSH host key discovery, so the earlier cloud result cannot stand in for a new run.

## December 29 follow-up: who needs access before the application works?

The VM ran, but we could not tell whether Roam started inside it. The VM was gone before we could inspect it privately. The operator needs a private way to use the application. The deployment agent also needs a way to inspect it **before** that application or its private route works. Those are different capabilities, not a rule that every human and agent must use different tools.

For the next sandbox, the operator reported enabling [IAP TCP forwarding](https://docs.cloud.google.com/iap/docs/using-tcp-forwarding), adding a firewall exception for SSH from the IAP range and updating the project IAM policy. At this checkpoint we had only the operator’s setup report in the private December 29 trial record. We had not yet checked the settings independently, created another VM or tried the tunnel. A tunnel does not authenticate the operating-system user or demonstrate that the owner can reach Roam. Test the administrative route separately from private browser access.

When the operator added the permission to read guest attributes, Google warned that it was in testing for custom roles. The role itself displayed GA. Check [support for the individual permission](https://docs.cloud.google.com/iam/docs/custom-roles-permissions-support) (`compute.instances.getGuestAttributes`), not just the role label, before relying on this way of discovering SSH host keys in production. The operator accepted the warning for the disposable experiment. If key discovery fails, stop rather than trusting an unknown host or opening public SSH.

## December 29, second trial: a running VM without Roam

For this disposable experiment the operator accepted a temporary credential isolation exception: processes under the same development user could access the short-lived credential. Budget alerts were not spending caps. We used one VM, a fixed twenty-minute deletion deadline and an auto-deleting boot disk. These precautions do not establish enforced cost limits or credential isolation and are not a standing exception.

On a fresh disposable Debian 12 VM, preflight, deployment and the running inventory comparison passed. We retrieved the guest's SSH host key through Google, pinned it for the trial and connected through IAP. **The guest check failed.** There was no Roam service unit. The startup launcher had reported success, but its journal recorded exit 127 from the script. The Node archive passed its digest check; the dynamic linker could not find `libatomic.so.1`. The guest's package manager showed `libatomic1` absent.

We added that package and required Node to report the pinned version before npm ran. We replaced the startup script on the **same VM** and reran the launcher. Node reported 26.15.1, systemd started Roam and the guest check eventually passed. Roam 1.11.0 ran as the expected non-root account with no workers. Its only observed TCP listener was on loopback and HTTP returned 200. The new offline check rejects the old startup script. This is evidence for an in-place repair, not a clean installation of the corrected version.

### Did Roam remember a change?

We expected an application setting to survive a guest reboot. With no clients or workers, we used the Roam CLI to turn off just the initially loaded canvas plugin and verified it was off. After one guest reboot the Linux boot ID changed, the VM and disk IDs and deletion schedule did not, and the service came back without manual intervention. The plugin still reported off, set by the application. We turned it back on and verified it loaded. This tests one setting, not recovery of a project or a lost disk.

The guest scenario failed intermittently after the repair, including after the reboot. Direct inspections and later runs passed. We did not establish the cause. We added stage-specific diagnostics instead of automatic retries. The revised check passed on the guest and a probe with a deliberately wrong VM ID stopped at the identity check.

The temporary SSH public key changed instance metadata. Status correctly flagged that difference. After removing the entry we added, status matched. A repeat deploy stopped at the existing trial and the VM and disk IDs stayed the same.

The private second-trial record identifies the original deployment by commit `41a37bf`, the in-place repair by tree `0bf63a60` and the diagnostic checks by tree `b5b0bdfe`. At this checkpoint deletion was still pending. Reconcile the VM and disk after the deadline. Only with empty inventory, no pending operation and enough authorized time and budget should we test the corrected installer from scratch. Keep owner access through Tailscale separate from the administrative login. Neither a working tunnel nor HTTP 200 proves an owner can sign in privately.

## December 29, third trial: would a fresh installation work?

The second trial's VM and disk were still listed five seconds past the deadline. The expired scenario started one minute past it and found neither. We made no manual deletion. With no unresolved create, we tested the same repair from scratch on a new Debian 12 VM. This was the last launch in the temporary access window, with the same shared-user exception and budget alerts, not hard caps. We used one e2-medium, one 30 GB auto-delete disk and a fixed ten-minute deadline.

Preflight and deployment at `ae67350` passed. Our first running check extracted the **old** commit by mistake. We reproduced the startup mismatch with `41a37bf`. With the deployed commit, all eight running steps passed. Record the tested revision as well as the target: even a fresh checkout can be wrong for that VM.

### A slow first response

The corrected installer started Roam without manual repair. We verified the Debian package and pinned Node version through IAP. The guest test failed at the loopback HTTP step. Later requests returned 200 in milliseconds and the guest test passed. We suspected that the first request after startup needed more than the probe's five seconds.

We repeated the canvas setting and guest reboot experiment. IAP could not connect to SSH during startup. Once we could connect, the first measured loopback request connected in under a millisecond but took **11.48 seconds** to return HTTP 200. The next took about three milliseconds. We observed a new boot with the same cloud resource IDs and deletion settings, the plugin still off and all four guest steps passing. We turned the plugin on and verified it loaded.

We allowed one HTTP request up to 25 seconds, with no automatic retry. After a separate service restart, the revised guest scenario passed on its first run. A local synthetic HTTP fixture delayed a 200 response by 6.3 seconds. The previous check failed, the new one passed and a 503 still failed. Each invocation made one request. The measurement explains why five seconds can be too short. It does not establish why the first response was slow, explain every earlier failure or establish an acceptable user wait.

We removed the temporary SSH entry and key. Status matched, repeat deployment was blocked and both resource IDs stayed the same. All eight running steps passed again.

### Cleanup and next check

Five seconds past the third deadline, status still found a VM and disk. The expired scenario started one minute past the deadline and found neither. A second check with the revised tests agreed. We did not intervene. We closed the local credential handoff. These checks do not cover other chargeable resources or final billing.

The private December 29 trial record identifies the deployed commit above, the revised probe by tree `7cdb043c` and the separate HTTP fixture. This run supports a fresh installation and recovery of one setting. It did not test a retained deployment or owner sign-in. Before another launch, establish who can reach the proposed Tailscale endpoint. Then test the owner's sign-in and denial to an unauthorized client separately from what a local HTTP probe sees.

## December 29 follow-up: a hostname is not a sign-in

We chose to separate [enrollment](../../stories/connect-roam-3920fb54-e51d-4013-a55e-25d06eaed680.md) from provisioning. A still-running VM should not need replacing just because the operator has not finished signing in. The [earlier local proxy rehearsal](2026-12-24-roam-cloud-trial.md) used a browser that already had administrative access. How will a new owner authorize the first hostname?

In a disposable local Roam 1.11.0 store, adding a top-level `hosts` list to `pi.json` produced an unknown-key warning. We then predicted the same warning only with that key and rejection of the new hostname with or without it. We started two fresh stores on separate loopback ports with `plugins.updateChecks` false, adding `"hosts":["node-01.lab.invalid"]` only in the second. After the loopback health check, we ran `pi-roam config check` against each running server’s directory and requested `/` with its loopback Host and with `Host: node-01.lab.invalid`.

| Configuration | Config check | Loopback host and port | Synthetic hostname |
|---|---|---|---|
| Control | Exit 0 | HTTP 200 | HTTP 403 |
| With hosts | Exit 1, unknown key ignored | HTTP 200 | HTTP 403 |

The private December 29 paired hostname check (script digest prefix `50e9384d`) records the commands and results. We stopped both servers and removed the temporary stores. This rules out that key, not every way to configure a hostname. It says nothing about the host actually forwarded by [Tailscale Serve](https://tailscale.com/docs/features/tailscale-serve). No cloud controller or tailnet login was used in this check.

For the [first private connection](../experiments/roam-cloud-factory.md#controller-only-setup-amendment-december-24), measure the forwarded host using a harmless page. If Roam needs that name added, try the owner's [Public address settings](https://github.com/earendil-works/pi/blob/v1.11.0/apps/roam/plugins/public-address/README.md) through a temporary private administrative connection. Stop if there is no private way to deliver the first sign-in. Do not infer access from a working proxy. Also reconcile the trial device separately: [tagged devices normally have key expiry disabled](https://tailscale.com/docs/features/tags#key-expiry).

## December 30: can a readiness check outlive its SSH key?

Yes, in our offline test. A cutoff for **new logins** did not stop work already admitted. That matters for [bounded access to the original VM](../../stories/connect-roam-3920fb54-e51d-4013-a55e-25d06eaed680.md#ac-3). The earlier cloud inspection used a temporary SSH metadata change. Can the agent check the guest without getting an administrative shell?

These were two separate checks:

- At `6de6a8e`, the [connect scenarios](../../software/factory-deployment/sandbox-tests/connect.feature) exercised a real SSH handshake over pipes with synthetic Google responses and tunnel transport. A different server key, a replacement during the handshake and a stalled connection all stopped setup. The CLI checks the server key, not the user's right to log in. Guest attributes are guest-writable, not an integrity guarantee.
- Separately, we tried an OpenSSH forced command inside a disposable ARM64 QEMU guest with no network adapter. Client and server used loopback, fresh synthetic keys and an unprivileged probe account. The Ubuntu 24.04 server (9.6p1-3ubuntu13) used a restricted authorized key with a fixed expiry. The forced command accepted only a literal readiness request. It returned the user ID, not real Roam status. Requests for another command or a shell returned our refusal. Forwarding to loopback SSH was denied. We needed the client's diagnostic, not just exit 255, to distinguish that denial from an unrelated connection failure.

The guest initially thought it was 1970. A key expiring in 2000 still worked. We set the guest clock explicitly for two fresh runs. In both, the key expired 18 seconds after the clock setting. We started a readiness request with a 22-second delay before expiry. A new login at second 20 was denied. Rolling the guest clock back restored access with the same key. Removing the authorization blocked a new login.

| Guest rule | What happened to the request already running? |
|---|---|
| Key expiry only | It returned the expected result. We observed completion by second 28, after the new login was denied. |
| Also limit the forced command to the remaining time less three seconds | We observed the delay process before cutoff. The SSH command failed at second 15 with no readiness result and the delay process was no longer listed. |

After the first run we expected a separate command timeout to stop the delayed work. The second run used GNU timeout with a kill signal. The margin was a test input, not a safety recommendation. We checked one process, not all possible descendants or an idle authenticated connection. The private December 30 SSH cutoff record includes the fixture scripts, package hashes and output digests starting `234f99e3` and `528e6329`. Keys were not retained.

This was not an IAP login, an isolated key holder or a production control. A caller able to change the guest, its clock or the authorization could invalidate the result. Before adding any login to deployment, decide who controls the single permitted operation and its deadline outside the agent's reach. Test an already authenticated connection, interruption, clock error and revocation separately from rejecting a fresh login. Do not grant a general shell just to run a readiness check.
