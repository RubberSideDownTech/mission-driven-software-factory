# Rehearse installing and upgrading Pi Roam — 856e3b2b-4d35-4bd9-a4d2-fa40364e5078
Status: In progress
Source: Operator’s 27 December 2026 request to build the two demonstrations before moving to the cloud. See the [Roam investigation](../notebook/entries/2026-12-27-roam-handoff.md).

## Outcome
As a factory operator, I want to try a specific Roam release on a disposable installation first so I can spot an upgrade that would lose work or expose it. After the rehearsal, ask whether the evidence was enough to decide whether to try that pair in a private cloud environment.

## Acceptance criteria
<a id="ac-1"></a>

### AC-1 — Start empty and private
- [x] **Given** an isolated disposable environment and a pinned starting release, **when** I install and start Roam on fresh storage, **then** the test owner can sign in to that version. There are no missions, sessions or development workers. An unauthenticated visitor cannot open the private connection the owner uses. No owner link or sign-in secret appears in the report.

[Local server rehearsal](../software/factory-deployment/tests/roam.feature), component tree `27fd81f9f5959df1f596f2d85ecb20185fe5d4a7`, synthetic data. Fresh Roam 1.11.0 reported no workers. The signed-in owner saw an empty root. The same connection without a token returned HTTP 401. The test report contained no owner link or token.

<a id="ac-2"></a>

### AC-2 — Restart without losing work
- [x] **Given** a saved test conversation and a changed setting, **when** I stop Roam and start a new process at the same release with the retained data, **then** the same owner can reopen the same conversation, read the saved message and see the changed setting. The visitor is still denied. A blank replacement store must not pass this check.

[Local server rehearsal](../software/factory-deployment/tests/roam.feature), component tree `27fd81f9f5959df1f596f2d85ecb20185fe5d4a7`, synthetic data. After a clean stop and restart on 1.11.0, the same owner read the unique message in the original private session and saw the changed display setting. The visitor received 401. A fresh store failed the installation identity check.

<a id="ac-3"></a>

### AC-3 — Prove recovery before changing versions
- [x] **When** I prepare to upgrade the stopped installation, **then** I can first restore an independent pre-upgrade copy in isolation on the original release and verify the same owner, message, setting and access restriction. Missing or failed recovery evidence prevents the new release from starting on the installation.

[Local server rehearsal](../software/factory-deployment/tests/roam.feature), component tree `27fd81f9f5959df1f596f2d85ecb20185fe5d4a7`, synthetic data. With the original moved aside, a restore from the stopped volume passed the identity, chat, setting and access checks on 1.11.0. Blank storage failed and yielded no upgrade action. Suppressing the verification result also blocked the upgrade.

<a id="ac-4"></a>

### AC-4 — Move the same installation to a newer release
- [x] **Given** a verified recovery rehearsal, **when** I start the selected newer Roam release on the original data, **then** I can identify both running versions in the results and verify the same owner, conversation, message, setting and visitor denial on the new release. A restart on the old version, an unavailable probe or an unverified result cannot count as an upgrade.

[Local server rehearsal](../software/factory-deployment/tests/roam.feature), component tree `27fd81f9f5959df1f596f2d85ecb20185fe5d4a7`, synthetic data. Live status matched the new process and reported 1.12.0 on the original store. The same checks passed, including visitor denial. Separate fault injections rejected an old binary, an unchanged version selection, missing visitor evidence and a missing message.

## Task packet
Target directory: software/factory-deployment/

Exercise the real server with synthetic data and no model calls, public endpoints, cloud account or access to the operator’s installation. This is a release rehearsal, not a deployment command, permission to update a running factory or proof of cloud isolation. Keep the factory software fixed.
