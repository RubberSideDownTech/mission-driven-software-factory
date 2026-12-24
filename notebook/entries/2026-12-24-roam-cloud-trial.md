# What would count as a cloud factory demonstration?

2026-12-24 · Operator discussion after the [worker recovery trial](2026-12-24-roam-worker-recovery.md).

**Try Daytona v2 for both planes, temporarily.** The operator chose an operational proof of concept, not a production migration. Use only available experimental credits. The [agreed scenario and proposed checks](../experiments/roam-cloud-factory.md) cover browser commissioning, a task completing with the workstation off, second-device review, two synthetic customers, worker and controller replacement, and cost. Record adverse results along the way. A blocker can inform a decision without satisfying the demonstration.

The first uncertainty is whether we can reach a clean controller safely. Daytona documents [private browser sign-in and WebSockets](https://www.daytona.com/docs/preview). Roam 1.11.0 checks the [forwarded host](https://github.com/earendil-works/pi/blob/v1.11.0/apps/roam/plugins/public-address/README.md) and requires its own [sign-in](https://github.com/earendil-works/pi/blob/v1.11.0/apps/roam/plugins/sign-in/README.md). We haven't demonstrated that combination. [Persistent disk](https://www.daytona.com/docs/persistence) can survive a stop; [Starter and Team session caps](https://www.daytona.com/docs/limits) are 24 and 48 hours respectively. A working preview wouldn't prove continuous operation.

**Browser setup only.** At the operator's request we exercised Playwright 1.66.1 with headless Chromium 161.0.8219.4 in the local ARM64 devcontainer. We used a temporary install and an offline synthetic page, not the existing Roam session. With filesystem and network restrictions, Chromium initially failed to start a usable page. Disabling the zygote and moving GPU work into the browser process let the check run. On two runs, clicking Save wrote a local storage marker, reloading retained it, and a second fresh context at the same origin saw no marker. The private December 24 browser preflight outputs record the failures and passing checks.

This tests browser automation and separate browser storage, not customer isolation, authorization or a second machine. Do not use these local launch settings for live customer sign-in. Next, establish a separate [controller project](https://www.daytona.com/docs/projects) outside worker credentials' reach. Test authenticated access and denial on a clean service before connecting any model or worker. If the route requires public access or weakens the host check, stop and try a different private route.

## December 24 follow-up: the browser reached an actual local Roam

The operator preferred reusing the experimental project. The [controller-only amendment](../experiments/roam-cloud-factory.md#controller-only-setup-amendment-december-24) defers creating more projects, not the access boundary. Don't put a controller in reach of an old worker key. The hosted Daytona MCP still returned `NOT_FOUND` on a read-only inventory request. That does not confirm an empty project.

We ran a clean local Pi Roam 1.11.0 with a temporary home and state directory, no connected model and a separate loopback port. The same Playwright and Chromium versions exercised its UI. We had to allow local account lookup for startup and exclude loopback from the browser's test DNS block. We did not use the operator's profile or existing Roam data.

- A fresh browser context showed the sign-in page. In another context, the disposable instance's one-time owner link led to a menu and WebSocket traffic. Reload opened a second WebSocket.
- We closed the signed-in page, stopped and restarted the test server with the same data and opened a new page in that browser context. The menu returned and the page received WebSocket frames. The unsigned context still showed sign-in, with no WebSocket observed.
- The same home request over loopback returned HTTP 200 with the local host name and 403 with an unconfigured test name. That agrees with the host check above. It does not tell us which name Daytona forwards.

The private December 24 Playwright output records the checks, failures and test instance shutdown. We removed the temporary state. This was a local setup check, not a test of a signed-in but unauthorized user, a live private preview, an interrupted job or a restore after controller loss. Check the forwarded host on a harmless page before trying real sign-in. If needed, register only the exact name through [Roam's address settings](https://github.com/earendil-works/pi/blob/v1.11.0/apps/roam/plugins/public-address/README.md).

## December 24 follow-up: two sign-ins on a local proxy

Could a second browser use Roam behind a private entry check without giving up Roam sign-in? The [local rehearsal](../experiments/roam-cloud-factory.md#rehearse-the-two-sign-ins-together) used a disposable Roam 1.11.0, the Playwright setup above and an HTTPS proxy on another loopback port. The test browser pinned the fixture certificate. A synthetic cookie stood in for admission, not a real identity provider. The proxy checked it on HTTP and WebSocket requests and stripped the cookie before forwarding. We configured the exact test host and port from the original local browser.

The sequence matched the prediction:

1. A fresh browser context without admission received HTTP 403. The proxy forwarded no requests.
2. With fixture admission alone, it reached the Roam sign-in page. We observed no WebSocket in that context yet.
3. After a separate one-time Roam sign-in, the forwarded browser received WebSocket data. Adding another synthetic name through Settings changed the response for that name from 403 to 200. The original browser showed the change without a reload. It was still present after reloading the forwarded page.
4. After removing admission, a new home request received 403. We did not check termination of already open connections.

The private December 24 Playwright run records these checks and three successful WebSocket upgrades. We stopped the synthetic instance, confirmed both ports were free and removed the test state. This narrows the next question to the actual provider route: can the operator configure the initial trusted name privately and retain both checks through that route? The local test used an already authorized local view. It did not establish a first login from outside the machine or test Daytona, an independent device or a cloud model session.
