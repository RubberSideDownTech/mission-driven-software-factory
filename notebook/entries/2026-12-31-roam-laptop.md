# Why keep Roam on the laptop?

31 December 2026 · One operator, one running installation. **Keep Pi Roam on the laptop and use Tailscale from the phone and iPad.** The operator wants to check work and respond away from the keyboard. That doesn't require the factory to run while the laptop is off. It does require the laptop, Roam and the forwarding path to stay available.

The [earlier cloud plan](2026-12-24-roam-decision.md) asked for independence from the workstation. We changed the requirement, not the verdict on that experiment. The [cloud and upgrade trials](2026-12-31-roam-deployment-lessons.md) are parked. Revisit hosting if work needs to continue through laptop downtime, or if sharing the host is incompatible with a mission.

## A ping worked. Why didn't the browser?

These are December 30 troubleshooting observations, not a controlled comparison. The operator reported the device results. The private mobile access notes record the sequence; we did not capture a browser trace proving which change caused each recovery.

- **Laptop:** Tailscale Serve proxied HTTPS to the locally forwarded Roam service. Roam accepted the configured public address in a local host-header check. The laptop could fetch its own HTTPS page. Neither check exercised the path from another device.
- **iPad:** a peer ping worked but the browser could not open Roam. The policy covered tagged destinations, not the operator's laptop. The operator reported success after adding a specific grant for HTTPS to that laptop. A separate port test failed even on the laptop, so it could not establish a remote denial. When a second device was added, iPad access briefly failed again and returned. We do not know why.
- **Phone:** the browser reported that it could not resolve the name. The operator reported success after enabling Tailscale DNS on the phone. Changing the server or expanding network access would not have answered that symptom.

If this recurs, start with the base HTTPS address **on the affected device**. Can it resolve the name? Can that source reach the intended destination on TCP 443? Does the proxy reach Roam with an accepted host? Can the intended user sign in and reopen the expected session? A successful check at one step does not answer the next. Keep sign-in links private. The [earlier local proxy test](2026-12-24-roam-cloud-trial.md) used an already authorized browser; it did not prove first sign-in on a new device.

## The one open architecture question

Can one person work across missions without repeatedly carrying context between agents or giving them each other's access? The [three-project proposal](https://github.com/RubberSideDownTech/mission-driven-software-factory/blob/c1422697d1b4a67319ab9b51515b907b2ed4db60/notebook/entries/2026-12-25-roam-deployment-gaps.md#L5-L23) is a starting point, not a prescribed layout. [Agent roles](https://github.com/RubberSideDownTech/mission-driven-software-factory/blob/ff28eca153f4aeacff248fe4e6112d84227a0aeb/notebook/entries/2026-12-29-roam-roles.md#L3-L11) need not dictate how many servers to run. Neither a Tailscale grant nor a private project establishes isolation. SSH can move commands off the host while conversations, tool results and backups remain under common administration.

Use synthetic work first. Record which tasks the operator had to relay or correct. Can an agent and its subagent do the assigned work while infrastructure blocks access to another mission and the controller? Confirm the targets are reachable by an authorized control. Repeat in both directions and withdraw one grant while the others continue. [Private places inherited machine access](2026-12-27-roam-grants.md), and [expected connector replies did not prove isolation](2026-12-29-repository-discovery.md). If sharing custody is unacceptable or a boundary fails, do not put those clients together.
