# One disposable Compute Engine controller

Run `./factory --help` from the checkout. This is an infrastructure trial, not a
retained deployment. The CLI calls gcloud directly. The pipeline client in
PR #8 is not on main. Its socket, selection and simulated results have no role
here. This checkout uses an explicit project, zone, network and expiry.

## Before enabling writes

- Use a reviewed copy and a **dedicated empty project**, one operator and one
  writer. Select the same project in gcloud and FACTORY_PROJECT. Set a fixed
  deletion time inside a single authorized one-hour window, allowing time for
  cleanup. Use the same values from a fresh checkout. Do not extend the window.
- Require externally enforced project, resource, egress and lifetime limits,
  an approved cost allowance and independent cleanup access before testing.
  Keep signing material and reusable credentials outside the workspace.
  A shell, this preflight, an IAM role and a budget alert do not enforce those
  limits. The CLI uses the provided gcloud identity; it cannot prove how access
  was obtained or constrain other programs. Do not run in a shared development
  environment with credentials. No access broker ships here.
- Provision a dedicated IPv4 VPC with a same-named normal subnet in the
  selected region. Allow required outbound HTTPS and Debian package access.
  Use an explicit ingress deny for all protocols from 0.0.0.0/0 targeting all
  instances. No ingress allows other than optional [IAP SSH](https://cloud.google.com/iap/docs/using-tcp-forwarding)
  (TCP 22 from 35.235.240.0/20 only). No higher-level firewall policies or
  shared networks. Verify this independently before provisioning. The trial
  uses ephemeral external IPv4 for outbound traffic, not public Roam access.
  Doctor and deploy read the [effective regional network rules](https://docs.cloud.google.com/compute/docs/reference/rest/v1/regionNetworkFirewallPolicies/getEffectiveFirewalls)
  before any create (requires compute.networks.getRegionEffectiveFirewalls).
  Status also inspects the instance's effective rules.
- No existing project startup scripts, project secrets or SSH dependencies.
  The VM has no service account. Do not add private keys, Tailscale auth keys
  or other credentials to the startup script or metadata.

## What the commands establish

Doctor checks the local runtime, gcloud project, initial VM and disk inventory,
zone, subnet, effective network ingress and window. It cannot confirm quota, active billing,
all IAM grants, internet egress, effective policy on a future VM or private access.
It stops at the first blocker. It will not pass after provisioning; use status.

Deploy repeats preflight, requests one Debian 12 VM and inspects current
resources. It does not wait for guest startup. The boot script checks the
[Node 26.15.1 Linux x64 digest](https://nodejs.org/dist/v26.15.1/SHASUMS256.txt),
installs Roam 1.11.0 without npm lifecycle scripts and starts a non-root
systemd service. The image family and transitive packages are not immutable.
The state directory lives on the boot disk across restarts, **not deletion**.
Service output is suppressed to avoid logging sign-in links. Tailscale,
owner enrollment, application checks and upgrade are not part of this slice.

Status checks the infrastructure and startup configuration only. A match is
not a service health check. Check private browser access and denial of
unauthorized access separately before trusting the installation. Neither
deploy nor status republishes provider errors or stores a local receipt.
If the response is lost or the observed inventory is incomplete, stop.
Use status and inspect pending provider operations; an empty list is not
proof a prior request never arrived. Never rely on a retry to clean up.

A [fixed termination time](https://cloud.google.com/compute/docs/instances/limit-vm-runtime)
and boot auto-delete are requested. Stopping a VM can strand it and its disk.
Recheck after the deadline, even if deployment failed. Reconcile any VM,
disk or other chargeable resource with the project owner before releasing
access; track billed usage independently. Status does not perform cleanup.

## Check this candidate without cloud credentials

From `software/`, install locked test dependencies with `npm ci --ignore-scripts`.
From `software/factory-deployment/`:

```sh
bun check --no-script
bash -n startup.sh
node ../node_modules/@cucumber/cucumber/bin/cucumber-js --import tests/steps.ts tests/sandbox.feature
```

The scenarios run the real commands in temporary checkouts against an
executable gcloud substitute. They do not prove live provisioning or run the
guest script. Live acceptance also needs an authorized supervised trial,
guest inspection, a restart and independent inventory checks after deletion.

## Check an authorized trial against Google Cloud (read-only)

Use a clean copy of the deployed candidate with the same project, zone,
network and **original** FACTORY_EXPIRES. Keep the active project matched.
Use externally bounded read access to the isolated project and a real
gcloud on PATH. From the same component directory as above, select one
phase explicitly. Neither command creates, changes or deletes resources.

While the one trial VM is running, leave several minutes before expiry:

```sh
FACTORY_LIVE_CHECK=running node ../node_modules/@cucumber/cucumber/bin/cucumber-js --import tests/live.ts --tags @running tests/live.feature
```

The scenario changes the expected time for one status invocation only.
It reads Google inventory before and after, including resource IDs and the
actual schedule. A mismatch is expected only for the altered input.

After the original deadline and time for provider cleanup:

```sh
FACTORY_LIVE_CHECK=expired node ../node_modules/@cucumber/cucumber/bin/cucumber-js --import tests/live.ts --tags @expired tests/live.feature
```

If the inventory is incomplete or not empty, inspect the project immediately.
Do not repeat deploy. Empty inventory alone cannot establish what removed
the resources or settle the bill. Neither phase tests installation or login.
