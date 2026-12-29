# Can we recover the old installation before trying the next Roam release?

2026-12-27 · [Earlier restart rehearsal](2026-12-24-roam-offline-rehearsal.md) · [Installation story and tested revision](../../stories/rehearse-roam-856e3b2b-4d35-4bd9-a4d2-fa40364e5078.md) · [Repeat the checks](../../software/factory-deployment/rehearsal.md)

A fresh store let the test owner sign in and denied the visitor. That looked like a healthy factory, but it was not the one we saved. Comparing installation identities caught the replacement and stopped the upgrade.

We ran real Roam processes locally on Linux with synthetic data. We kept the client and factory code fixed. We restarted 1.11.0, stopped it, moved the original aside, copied the volume and tested a restore on 1.11.0. Only then did we start 1.12.0 on the original. Both versions returned the same owner, private conversation, message and changed display setting. Both rejected an anonymous connection on the same channel. We signed in afresh each time. We did not test existing browser sessions or running jobs.

The data directory alone is a poor boundary for a disk migration. On these runs Roam also created a file-vault key directory beside it. See `plugins/secrets/file-vault.ts` in the pinned starting package. We included both in the disposable volume. There was no saved credential to decrypt, so this is not evidence that a production restore can recover one.

For a private cloud trial, repeat the identity and access checks after replacing the machine, not just the process. Before relying on recovery for populated installations, test a disposable vault value with the key held separately. Withhold the key as a control: the value should be unavailable, even if the conversation survives.
