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
installs Debian's libatomic1 runtime dependency and checks Node can report
the pinned version before running npm. It installs Roam 1.11.0 without npm
lifecycle scripts and starts a non-root
systemd service. The image family and transitive packages are not immutable.
The state directory lives on the boot disk across restarts, **not deletion**.
Service output is suppressed to avoid logging sign-in links. Tailscale,
owner enrollment and upgrade are outside this slice. The optional guest
test below is separate from deployment.

A successful deploy prints the numeric ID from the creation response after
checking it against live inventory. Keep it privately. A later status
check cannot recover that original identity. See `./factory connect --help`
for preparation. Install the locked dependencies from `software/` with
`npm ci --ignore-scripts` before obtaining any authorization. With the
original trial settings and externally bounded read and IAP tunnel access,
`./factory connect` checks that ID against current inventory and repeats
the infrastructure assessment. The hidden prompt requires
a private unrecorded terminal and Bash. Enter the decimal ID exactly as
printed, or submit a blank line to cancel. Do not run this through a
shared terminal, recorder or agent session with real inputs.

This is a **read-only checkpoint**, not authorization. Even a match exits 3.
After an infrastructure match, the CLI requires exactly one ED25519
key in the guest's published host keys. It rechecks the original VM ID
and running state before and after the SSH handshake. It uses gcloud 596's
`compute start-iap-tunnel` with `--listen-on-stdin` on TCP 22, not
`compute ssh`, a local listener or direct SSH. The SSH library must complete
the handshake with the expected key. The CLI closes the tunnel without
attempting user authentication, running a remote command or changing SSH
metadata. Check SSH startup and the IAP grant separately if this fails.
Never bypass a mismatch by accepting a key offered over the tunnel.

This does not verify the bounds of the grant, the guest's internal VM ID,
Roam readiness or Tailscale access. A previous match cannot authorize a
later change. Recheck the original ID, target and expiry and authenticate
the intended guest on the actual administrative connection before any write.

Deployment enables [guest attributes](https://docs.cloud.google.com/compute/docs/metadata/manage-guest-attributes)
on this VM so the Google guest agent can publish its SSH host keys at
first boot. Read the host keys through the authenticated provider API
(`compute.instances.getGuestAttributes`, query path `hostkeys/`), not
by accepting a key presented over an unverified connection. Any process
in the VM can write guest attributes. They do not attest to guest integrity.
Never store secrets there. Deployment does not grant a login, open a port
or change project metadata. An older trial without this setting will
report startup drift; do not recreate it to clear the warning.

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
node ../node_modules/@cucumber/cucumber/bin/cucumber-js --import sandbox-tests/steps.ts sandbox-tests/sandbox.feature sandbox-tests/connect.feature
```

The scenarios run the real commands in temporary checkouts against an
executable gcloud substitute. Connect examples use Linux util-linux `script`
to drive a pseudoterminal with echo initially enabled and synthetic IDs only.
A local SSH server on pipes uses disposable fixture keys. The IAP transport
and Google APIs are substitutes. The scenarios do not prove live IAP access
or provisioning or run the guest script. Live acceptance also needs an authorized supervised trial,
guest inspection, a restart and independent inventory checks after deletion.

## Check an authorized trial against Google Cloud (read-only)

Use a clean copy of the deployed candidate with the same project, zone,
network and **original** FACTORY_EXPIRES. Keep the active project matched.
Use externally bounded read access to the isolated project and a real
gcloud on PATH. From the same component directory as above, select one
phase explicitly. The checks do not provision, restart or delete resources.

While the one trial VM is running, leave several minutes before expiry:

```sh
FACTORY_LIVE_CHECK=running node ../node_modules/@cucumber/cucumber/bin/cucumber-js --import sandbox-tests/live.ts --tags @running sandbox-tests/live.feature
```

The scenario changes the expected time for one status invocation only.
It reads Google inventory before and after, including resource IDs and the
actual schedule. A mismatch is expected only for the altered input.

Before enrollment, once startup has had time to finish, check the guest
separately. Require an operator-approved private SSH route to this exact
VM, such as Google IAP. Set FACTORY_SSH_CONFIG to an absolute path outside
the checkout to a trusted OpenSSH configuration with alias `factory-roam`.
Pin the host key independently and require noninteractive access as a user
allowed to run the inspection as `factory-roam` with sudo. Do not enable
public SSH or put credentials in the checkout, command line or metadata.
Review the configuration and both shell scripts before running them.

```sh
FACTORY_LIVE_CHECK=guest node ../node_modules/@cucumber/cucumber/bin/cucumber-js --import sandbox-tests/live.ts --tags @guest sandbox-tests/live.feature
```

The probe checks the guest's instance ID against provider inventory,
the enabled, active unit's main PID against the running Roam version and
worker count, and ownership of the loopback listener and its HTTP response.
The probe gives a single HTTP request up to 25 seconds because the
first response after startup can take longer than five seconds. It
discards the body. This tests readiness, not response time under load.
A pass does not establish sign-in, access
through Tailscale or persistence across a reboot. A failure names the
inspection stage, not necessarily the cause. Check guest readiness
separately from startup script launcher status. Keep guest logs private.

If an authorized temporary SSH login adds a public key to instance
metadata, expect status to flag startup drift while that entry exists.
Run the infrastructure comparison before adding it. Remove only the
trial's own entry, dispose of the temporary key and recheck status.
Do not relax the metadata comparison to allow arbitrary SSH keys.

For a supervised persistence check on an empty disposable trial, record
the instance and disk IDs, deletion schedule, guest boot ID and state of
an unused optional plugin. As the Linux user `factory-roam`, use
the installed Roam CLI with the service's store to switch only that
plugin off. Confirm the setting took effect. Reboot the guest once, not
a cloud stop/start. Require a new boot ID, unchanged cloud IDs and
deletion settings, a passing guest check without manual service startup
and the plugin still off. Restore the plugin and verify it loads. This
changes application state; the read-only scenarios do not perform it.

After the original deadline and time for provider cleanup:

```sh
FACTORY_LIVE_CHECK=expired node ../node_modules/@cucumber/cucumber/bin/cucumber-js --import sandbox-tests/live.ts --tags @expired sandbox-tests/live.feature
```

If the inventory is incomplete or not empty, inspect the project immediately.
Do not repeat deploy. Empty inventory alone cannot establish what removed
the resources or settle the bill. The expiry check needs no SSH access.
