# Can we replace the private grader packages with one build?

2026-12-26 · **One cache passed local installation checks. It has not run on a worker.** Earlier [offline repairs](2026-12-24-benchmark-grading.md#follow-up-2026-12-25-what-changed-when-the-lock-succeeded) added packages and resolver metadata in stages. A large package failed the earlier storage preflight. We used smaller variants during calibration. A new operator should not need those directories or a list of exceptions by problem.

## What did a clean cache need?

In exploratory checks, a successful pip-style install left an offline project unable to resolve its dependencies. After an online lock, an offline sync still failed to obtain a wheel. Preparing a fresh project with sync alone left the pip-style check missing metadata. These are different operations even when the requested package versions agree.

We [prepared both paths](../../.devcontainer/offline/prepare-seed) from an empty seed with uv 0.9.18 and Python 3.12.12 on Linux ARM64, targeting Linux x86-64 wheels. We checked 19 installed scorer versions separately. From [fresh copies of the seed](../../.devcontainer/offline/verify-seed), with uv offline, the pip-style installation and the project lock and sync both produced the expected 54 package versions. Two smaller projects declared minimum Python versions of 3.10 and 3.11. Each installed the same nine expected packages for Python 3.12. Removing the xxhash wheel cache, the 3.11 PyYAML resolver record or the 3.11 rpds-py resolver record in separate controls stopped verification.

## Could the package fit?

Before staging a proxy, we predicted that reserving space for files that coexist would fit the earlier worker’s free space where summing all files would not. We replaced only the seed in an existing trusted grader archive, estimated the expanded size by the change in allocated blocks and staged a tiny synthetic source. No submission ran. With the same 1 GiB working allowance, the old calculation required about 3.27 GiB. The [revised calculation](../../software/scb-problem/fabro-grade/setup.ts) required about 2.86 GiB against roughly 3 GiB available in the earlier example. The outer archive is removed before the runtime expands. Neither calculation measures peak usage during evaluation.

**Retrace and next check.** See the private December 26 offline build checks: preparation and verification logs, one refusal per missing input and the staged size comparison. Run the [clean AMD64 build](../../software/scb-problem/fabro-grade/deployment.md#check-the-offline-package-before-dispatch) before commissioning. Docker was unavailable in this development environment. Cross-installation did not exercise the native binaries, the image’s unprivileged account or worker storage. If the clean build passes, check actual installation, cache copies, grading and disposal in an authorized isolated run before retiring the smaller-package option.
