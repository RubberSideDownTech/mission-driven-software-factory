# How small can an always-on Roam controller be?

25 December 2026 · Pi Roam 1.11.0 · Sizing screen, not a deployment test

The [controller and worker investigation](2026-12-24-roam-decision.md) separates hosting sessions from running builds. The [Railway template](https://railway.com/deploy/pi-roam) reports about 220 MB idle and peaks around 430 MB. Would a 1 GiB VM still be comfortable with several sessions? The [runner](https://github.com/earendil-works/pi/blob/v1.11.0/apps/roam/plugins/runner/README.md) runs one process per live session worker on the controller, even with a remote checkout.

## Observed here

After a quick RSS check but before sampling proportional memory, I expected one session to fit and three to be tight. My planning assumptions were 300 MiB for the OS and access services and 20% headroom for bursts. Neither is a measurement.

On a shared Linux ARM64 development host, I took seven samples five seconds apart of the running supervisor, server, three session worker processes and direct pi-env helper. The first attempt stopped on denied accounting access to ssh-agent. The repeat excluded it throughout. For each sample sum `Pss` and, separately, `SwapPss` in `/proc/<pid>/smaps_rollup` across these processes and divide KiB by 1024. PSS apportions shared pages rather than counting them in full for each process. The private sizing session retains the sampling commands and aggregate readings, not a replayable workload.

- Resident share: **612.2–617.9 MiB**. Proportional swap: **96.2 MiB**. CPU time across the group increased about 0.57 seconds over 30 seconds (user and system ticks in `/proc/<pid>/stat`).
- This was ordinary use, not a load test. Three workers present doesn't mean three busy agents or three missions. We didn't measure one session alone, peak memory, OS overhead or a target VM. Swap on a shared host isn't proof of controller memory pressure. A dedicated machine may also share fewer pages.

If the swapped pages become active, about 714 MiB plus the assumed 300 MiB leaves only 10 MiB of 1 GiB. Even without swap, 618 + 300 leaves less than the desired margin. **Screen for at least 2 GiB** for a VM. This isn't a minimum requirement or proof that 1 GiB fails.

## Monthly price screen

Public US dollar prices checked 25 December via Firecrawl, before tax. Compare an always-on controller only. Assume an existing domain, [free Cloudflare access tier](https://www.cloudflare.com/plans/zero-trust-services/) and no paid load balancer. Exclude workers, inference, extra traffic, independent backups and recovery operations. No account checks or purchases.

- **Google Cloud, Iowa:** [free tier](https://cloud.google.com/free/docs/free-cloud-features) if available, one e2-micro with standard persistent disk within 30 GB-months. [One in-use IPv4](https://cloud.google.com/vpc/network-pricing) adds $0.005 × 729 paid hours = about $3.65 in a 730-hour month. The [2 GiB e2-small](https://cloud.google.com/products/compute/pricing/general-purpose) adds $0.016752855 × 730 for about **$15.87** total before any disk charges. Both assume the account's free IPv4 hour is unused and direct inbound access is blocked.
- **Managed alternatives:** [Render](https://render.com/pricing) lists 512 MB for $7 and 2 GB for $25 before storage. [Railway](https://docs.railway.com/pricing/plans) describes Hobby as personal ($5 minimum, metered) and Pro as professional ($20 minimum). Don't assume a client workload qualifies for the cheaper plan.
- **[OVHcloud US](https://us.ovhcloud.com/vps/):** VPS-2 lists 8 GB from **$8.50**, including IPv4 and weekly backup. The cheaper [VPS-1 configurator](https://us.ovhcloud.com/vps/configurator/?planCode=vps-2027-model1) showed unavailable. The [VPS-2 configurator](https://us.ovhcloud.com/vps/configurator/?planCode=vps-2027-model2) showed a 12-month selection, not a verified month-to-month quote. A provider backup alone doesn't prove Roam recovery.

**Next:** verify the no-commitment US price, availability and automated SSH enrollment before choosing a host. The [Terraform resource](https://github.com/ovh/terraform-provider-ovh/blob/master/docs/resources/vps.md) places orders and documents an image requirement for SSH keys. An [open report](https://github.com/ovh/terraform-provider-ovh/issues/1229) flags a creation problem; applicability is unverified. Reject the option if it needs an unapproved commitment or unreliable enrollment. Only after authorization, run the [private bootstrap](2026-12-24-roam-bootstrap.md) with concurrent synthetic sessions, restart and backup. Check total host memory, swapping and responsiveness during bursts before accepting a size.
