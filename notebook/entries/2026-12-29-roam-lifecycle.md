# Does a deletion deadline tell us the sandbox is gone?

2026-12-29 · **No.** In the first disposable Google Cloud trial, the VM and its boot disk were both still listed just after the deadline. A check that treats the clock as proof of cleanup would have missed them.

We were testing [the direct CLI’s inventory and deadline checks](../../stories/roam-sandbox-34b1479c-749a-4c3a-85cd-d14bb7d7b65d.md), not measuring typical deletion latency. One temporary sandbox held one VM and one auto-delete boot disk. Google reported the termination action as DELETE. We left the schedule alone. This exploratory run used an operator-approved temporary credential exception and budget alerts, not proof of isolated credentials or a spending cap.

## Could the test catch a wrong answer?

We expected status to compare the requested deadline with the provider’s schedule. While the VM was running, we tried the original expectation, a time one minute earlier and the original again. We changed only the input to the read-only command. The manual check and then the [running scenario](../../software/factory-deployment/tests/live.feature) gave match, deadline mismatch, match. The scenario also compared the VM and disk IDs and actual deletion settings before and after. All eight steps passed.

## What happened at expiry?

The fixed deadline was 13:41:31 UTC. Status matched about a minute before it. A check started four seconds after the deadline reported one VM and one disk and warned that resources remained. Separate inventory reads showed the VM stopping and the disk ready. We did not intervene.

A fresh status check started one minute after the deadline found zero VMs and zero disks. At 100 seconds past the deadline the automated expired scenario passed all three steps. It listed VMs and disks separately from invoking status. Both checks use the same provider, so this is a comparison of observations, not independent proof of the cause or precise time of deletion. Exit 3 here means the trial expired, not that a provider call failed.

## What to keep testing

Keep the [two live checks](../../software/factory-deployment/commands.md#check-an-authorized-trial-against-google-cloud-read-only) separate from the 43 scenarios using a substitute. The live checks read an existing authorized trial; they do not provision a new one. Inspect surviving resources rather than assuming every delay will resolve. Check final charges separately.

The private December 29 trial record retains the direct CLI candidate (Git tree `1fc8d3b7`), status observations and results for the live scenarios added in tree `ce5c1e6c`. The runtime and startup script stayed fixed. The next useful observation is inside the guest: did the pinned Roam process actually start as a non-root user, listen only on loopback and retain synthetic state across a restart? We had no private inspection path in this run. A matching VM cannot answer those questions.
