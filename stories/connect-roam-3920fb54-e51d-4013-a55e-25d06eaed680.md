# Connect the existing Roam controller for private browser access — 3920fb54-e51d-4013-a55e-25d06eaed680
Status: In progress
Epic: Private Roam trial
Order: 2
Source: On 29 December 2026 the operator named the private access step `./factory connect` in the sequence prepare, deploy, connect and check status. For the first trial, the operator chose network selection during interactive Tailscale sign-in.

## Outcome
As the operator, I want to open the same private Roam installation from my laptop and phone, so I can leave the laptop behind without provisioning a second controller. Observe whether I can finish an interrupted sign-in using the CLI guidance alone and count the interventions I need.

## Acceptance criteria
<a id="ac-1"></a>

### AC-1 — Find the next step
- [ ] **When** I run `./factory connect --help` offline from the checkout without Bun or credentials, **then** it exits successfully without contacting a service or changing anything. It explains that `./factory connect` establishes private browser access to an existing controller, not a session to keep running. It shows `./factory connect` with the original `FACTORY_PROJECT`, matching `CLOUDSDK_CORE_PROJECT`, `FACTORY_ZONE`, `FACTORY_NETWORK` and `FACTORY_EXPIRES` in the environment. It explains how to confirm the numeric instance ID supplied by deployment and select the tailnet at sign-in. It distinguishes that choice from the GCP network. It explains required access, human approvals, cleanup and how to interpret the result. From `./factory doctor --help` I can follow the sequence: prepare with `./factory doctor`, deploy with `./factory deploy`, establish access with `./factory connect` and check infrastructure with `./factory status`. Preparation covers device approval, restricted grants, MagicDNS, HTTPS and separate Roam sign-in.

<a id="ac-2"></a>

### AC-2 — Keep provisioning separate
- [ ] **When** I run `./factory deploy`, **then** provisioning can finish without a Tailscale account, a browser or an enrollment prompt. A successful deployment shows the original numeric instance ID from the creation response for me to retain privately. A missing or uncertain identity is not a successful handoff. A later inventory match cannot supply the original ID. Deployment neither joins a tailnet nor publishes Roam. Neither `./factory doctor` nor `./factory status` starts or resumes enrollment.

<a id="ac-3"></a>

### AC-3 — Work only on the approved trial
- [ ] **Given** the original trial environment and time-limited access, **when** I run `./factory connect`, **then** it prompts privately for the numeric instance ID recorded for the approved trial before any write. A missing, invalid or unconfirmed ID stops the command without changes. It never assumes the currently discovered VM is the approved one. It checks the instance ID against the [matching running trial](roam-sandbox-34b1479c-749a-4c3a-85cd-d14bb7d7b65d.md#ac-5) and verifies the intended guest through authenticated IAP administration before changing it. Without bounded authority or with an absent, replaced, expired, mismatched or unverifiable target, it stops with the reason and next check, without a write. Enrollment never provisions or replaces infrastructure, extends the trial, changes firewall or tailnet policy, or starts workers or models.

<a id="ac-4"></a>

### AC-4 — Authorize one controller
- [ ] **Given** an eligible [deployed VM](roam-sandbox-34b1479c-749a-4c3a-85cd-d14bb7d7b65d.md#ac-3) and the operator's restricted tailnet, **when** I run `./factory connect`, **then** it installs Tailscale if needed on that VM and guides me through browser authorization and device approval. I choose or confirm the destination during Tailscale sign-in without separately supplying a tailnet ID or DNS name. I can verify the controller and its neutral machine name before approving. Before serving anything, the command verifies that this controller belongs to the network I authorized, is approved and has only `tag:factory-controller`. It also requires confirmation of the effective access rules in [AC-7](#ac-7) before serving, not just a matching tag. It does not adopt an unrelated existing membership or change it. Pending, refused, conflicting or unverifiable authorization stops setup without publishing Roam or claiming success. My personal devices stay untagged.

The choice at sign-in authorizes the join. If I pick the wrong network, the device may already have joined it. If I report a mistake or the membership conflicts with my authorization, I need to see how to remove that device before retrying.

<a id="ac-5"></a>

### AC-5 — Keep sign-ins private
- [ ] **When** I authorize the controller and sign in to Roam, **then** each private handoff reaches only the operator. No reusable enrollment key or tailnet administration credential is needed by the CLI. Credentials and sign-in links stay out of agent reach, command arguments, normal output, logs, traces, metadata and the checkout, including on failure. Without a private handoff the command stops rather than displaying secrets.

<a id="ac-6"></a>

### AC-6 — Reach Roam as the owner
- [ ] **Given** the approved controller, **when** I follow `./factory connect` through first access, **then** it sets up private HTTPS, guides me through private owner setup while preserving independent Roam sign-in and checks that Roam accepts the exact forwarded hostname. From my approved laptop and phone I can sign in separately to the same initially empty Roam over Tailscale Serve HTTPS on TCP 443, receive a live update and reconnect. Normal use from the phone needs neither the laptop nor an administrative tunnel. Once connected, I can close the CLI and return directly to the private URL without repeating setup. No additional Mac installation is required.

<a id="ac-7"></a>

### AC-7 — Reject unintended access
- [ ] **When** I check access to that installation, **then** an excluded device cannot connect, a signed-out browser on an approved device cannot read private content, and Roam rejects an unapproved hostname. Roam listens only on loopback. There is no Funnel, public Roam or public SSH. Tailnet access permits only the owner's approved devices to reach controller HTTPS, not SSH or other ports. The controller cannot initiate tailnet connections to the personal devices.

<a id="ac-8"></a>

### AC-8 — Resume connection setup without repeating enrollment
- [ ] **When** I repeat `./factory connect` after interruption or completion, **then** it checks current state and continues from the first unfinished step without duplicating the device, discarding Roam state or repeating completed approvals. If approval is still pending it directs me to that request. If the outcome is unknown it stops for reconciliation instead of starting another request. A matching completed setup is left unchanged. A stalled approval ends with a bounded wait and next action. No enrollment step may proceed past the original deadline or grant.

<a id="ac-9"></a>

### AC-9 — Distinguish setup from proof
- [ ] **When** `./factory connect` completes, fails or times out, **then** I can tell which checks passed, what failed or remains unverified and what to do next. A VM match, connected device, configured proxy or HTTP 200 alone never establishes owner sign-in or exclusion. The command returns zero only for a verified matching device, private Serve configuration and responding Roam at the intended hostname. It lists outstanding browser and denial checks separately from setup. Pending authorization or unfinished configuration returns nonzero. Setup success does not require completing the separate browser tests.

<a id="ac-10"></a>

### AC-10 — Account for the enrolled device
- [ ] **When** I end the trial, including after a partial enrollment, **then** the CLI guidance lets me identify and remove only the trial's Tailscale device and verify it is absent independently of [VM and disk cleanup](roam-sandbox-34b1479c-749a-4c3a-85cd-d14bb7d7b65d.md#ac-6). After removal the device has no further tailnet access. If I cannot verify removal, cleanup remains unresolved. Deletion of the VM alone does not establish revocation.

## Task packet
Target directory: software/factory-deployment/

Follow the [controller-only rehearsal](../notebook/experiments/roam-cloud-factory.md#controller-only-setup-amendment-december-24) and [credential isolation](../decisions/0006-contain-agent-execution-through-infrastructure.md). This proposal grants no cloud spending, enrollment or retention authority.
