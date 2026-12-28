# Can Fabro use the worker capacity we have?

28 December 2026 · While preparing to [repeat the plain-doer calibration](2026-12-28-scb-plain-doer.md), we found credits in a Daytona v2 organization the operator could not see in the v0 dashboard. We want to run more independent problems in parallel. **Keep the existing v0 route for now. Reconsider Fabro as the orchestrator if its provider support lags the releases we need.**

## What we could verify

[Fabro’s Daytona instructions](https://docs.fabro.sh/integrations/daytona) point to `app.daytona.io` and require sandbox and snapshot permissions. Compare the Daytona SDK entries in [our installed revision](https://github.com/fabro-sh/fabro/blob/526d61b9e513613c7eca03a8d2036cdc56ea63af/Cargo.lock#L1659-L1661) and [upstream main when checked](https://github.com/fabro-sh/fabro/blob/f4df4ee328ed9b094a94a4b41c079d5d214c7b98/Cargo.lock#L1659-L1661). Both pin the same Rust SDK revision. The [upstream driver](https://github.com/lithoscomputer/sandbox-driver/blob/2eb27bb8fd9bfbfb5f49bce8be419fe0eb1aa2c7/crates/sandbox-driver-daytona/src/provider.rs#L749-L757) still sends archive and delete intervals. [Daytona’s migration guide](https://www.daytona.com/docs/migrate-from-v0) says v2 has neither an archive state nor a delete-after-stop timer.

We found no documented native v2 path in those revisions. That is a potential constraint on our choice of workers, not evidence of Fabro’s general release cadence. We did not test a v2 endpoint with Fabro.

[Daytona can copy a user-created default-project key to v0](https://www.daytona.com/docs/api-keys). The operator saw that option. A working key would establish authentication, not which [credits](https://www.daytona.com/docs/billing#credit-balances) apply or how many workers can run [concurrently](https://www.daytona.io/docs/en/limits/). Check the effective organization, permissions, billing eligibility and capacity before replacing the server credential. See the [earlier inventory discrepancy](2026-12-24-roam-daytona.md).

## What if we keep Fabro but change workers?

[Fabro supports Docker](https://docs.fabro.sh/execution/environments). Our [doer](../../software/available-assembly-lines/plain-doer/launcher.ts), [grader](../../software/scb-problem/fabro-grade/grade.ts) and [release checks](../../software/available-assembly-lines/plain-doer/disposal.ts) explicitly require Daytona. That coupling is ours. Changing a provider setting alone would not run this experiment.

If v0 capacity limits throughput, first test one synthetic job on an isolated Docker worker host, separate from the controller and the frozen runs. Require offline grading, bounded worker lifetime, intact evidence and verified disposal before comparing throughput. Measure completed, verifiable checkpoints per hour at the same model budget. More workers may not help if subscription limits are the bottleneck. We have not measured a Docker speedup.
