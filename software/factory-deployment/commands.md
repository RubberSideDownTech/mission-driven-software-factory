# Submit a deployment and check its status

Start with `./factory --help` at the repository root. These commands are a client of an external delivery pipeline. **This checkout has a test service only.** It does not set up a trusted executor, prove operator identity, or deploy Roam. A successful command means you got a report. Read the state, not just the exit code.

## Check prerequisites

Run `./factory doctor` from a trusted operator terminal with a reviewed copy of the CLI. One read-only report covers local command settings, Google Cloud and Tailscale. `./factory --help` and `./factory doctor --help` run no checks, even without Bun.

Doctor checks the request ID format and local socket file without contacting the pipeline. It also calls the installed operator tools, even if local setup is missing. Confirm the displayed project and zone; the current client does not change its deployment target based on gcloud settings. Only the simulator is supplied here. It cannot establish live readiness.

Do not sign in to Google from an agent workspace. When the repository devcontainer identifies itself, doctor runs local checks only and reports the other checks as unknown. Environment markers are only a guard against mistakes, not an isolation boundary.

The checks use [gcloud auth list](https://docs.cloud.google.com/sdk/gcloud/reference/auth/list), [configuration](https://docs.cloud.google.com/sdk/gcloud/reference/config/get), [billing](https://docs.cloud.google.com/sdk/gcloud/reference/billing/projects/describe), [enabled services](https://docs.cloud.google.com/sdk/gcloud/reference/services/list), [zone status](https://docs.cloud.google.com/sdk/gcloud/reference/compute/zones/describe) and [Tailscale status](https://tailscale.com/docs/reference/tailscale-cli). An active selection is not a grant. A connected device does not prove the private route or access policy. No VM, account, API or network setting is created or changed. These checks cannot predict capacity or spending.

## Try the commands without a cloud account

Use an isolated Linux test environment without credentials or access to live services. Use Node 26 and Bun 1.4.5 as in the devcontainer. From the repository root in one terminal, start a synthetic service for one request:

```sh
node --input-type=module <<'JS'
import { mkdtempSync, rmdirSync } from 'node:fs'
import { Pipeline, id } from './software/factory-deployment/command-tests/pipeline.ts'
const dir = mkdtempSync('/tmp/factory-')
const service = new Pipeline()
service.authorized = true
service.server.listen(`${dir}/test.sock`, () => {
  console.log(`export FACTORY_PIPELINE_SOCKET=${dir}/test.sock FACTORY_REQUEST_ID=${id}`)
})
process.on('SIGINT', () => service.server.close(() => rmdirSync(dir)))
JS
```

In a second terminal at the repository root, **first** copy the printed `export` line to select the simulator. Then run:

```sh
./factory status
./factory deploy
./factory status
./factory deploy
```

Expect `SIMULATION` on every report. The first status is `pending`. Submission changes it to `accepted`. The last command reports that nothing new started. No VM exists. The fixture holds its record only until you stop it with Ctrl-C. Close the second terminal to discard its settings.

## Check the command contract

From the repository root with the same isolation:

```sh
npm ci --prefix software --ignore-scripts --no-audit --no-fund
cd software/factory-deployment
bun check --no-script
node ../node_modules/@cucumber/cucumber/bin/cucumber-js --import command-tests/steps.ts command-tests/commands.feature command-tests/doctor.feature
```

The [doctor scenarios](command-tests/doctor.feature) use temporary executables in place of real tools. The [submission scenarios](command-tests/commands.feature) launch the actual executable in fresh directories against an external Unix socket service with simulated records. They check command behavior, not protection from a hostile local process. A disconnected client must use the same request ID to investigate, never infer failure from a missing reply.

## Pipeline interface

The trusted setup must provide an endpoint the workspace cannot substitute and a nonsecret request ID bound externally to one installation, target, reviewed release and limits. A socket, an ID, a signed-in laptop and a checkout are **not** proof of authorization. The service must independently verify authorization for the operation, limit access to its records and keep credentials out of the workspace. It must durably record intent, reconcile uncertain effects and never start a second installation for the same request. Status cannot cause a mutation. None of those enforcement mechanisms ships in this client.

The client sends one newline-terminated JSON object over a new Unix stream, e.g. `{"action":"deploy","id":"test-17"}` or `{"action":"status","id":"test-17"}`. The service returns one UTF-8 JSON object and closes the stream within five seconds (maximum 16 KiB):

```json
{"id":"test-17","target":"lab-west","release":"F1","mode":"simulation","result":"submitted","state":"accepted","resources":[],"monthlyUsd":null}
```

- Use nonsecret identifiers in the format shown by `--help` for the request, target, release and resource references. Use `null` for unknown resources or unknown estimated monthly USD, not zero. Do not include sign-in secrets. Mode is `simulation` or `live`.
- Deploy returns `submitted` with `accepted`, `refused` with `refused`, or `existing` with the earlier state (`accepted`, `running`, `failed`, `unknown` or `verified`). Status returns `report` with any of those states, `refused` or `pending` (known not submitted).
- `verified` requires resource references. Only the pipeline can establish live verification, including current independent observations of the intended installation and access restrictions. The client displays the pipeline’s claim; it does not verify the installation itself.
