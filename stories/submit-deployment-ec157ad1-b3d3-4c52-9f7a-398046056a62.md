# Submit and follow a deployment without Pi — ec157ad1-b3d3-4c52-9f7a-398046056a62
Status: Complete
Source: On 28 December 2026 the operator chose direct deploy and status commands from the checkout, with Pi optional for troubleshooting. Upgrade is separate.

## Outcome
As the operator I want to submit one deployment and find its outcome after a disconnect, so I can tell whether to wait or investigate without starting another installation. After the first trial, ask whether I could find the original request and choose the next action without the original terminal or an agent.

## Acceptance criteria
<a id="ac-1"></a>

### AC-1 — Discover the commands
- [x] **When** I run `./factory --help` at the repository root without setup or credentials, **then** it succeeds without contacting the pipeline or changing state. It explains that `./factory deploy` submits a deployment request to the external pipeline and `./factory status` reads its outcome without resubmitting. It describes the required preselection and connection settings, possible costs, results and exit codes.

[CLI test with simulated pipeline](../software/factory-deployment/command-tests/commands.feature) · tree `84513ed487e50a0f75ab908baf4753da9fa29531`. With no setup and with an endpoint available, `./factory --help` returned 0 with both commands, settings, costs and exit codes. The service saw no requests.

<a id="ac-2"></a>

### AC-2 — Submit without an agent
- [x] **Given** a fresh checkout and a protected delivery pipeline that binds one authorized request to its preselected target, reviewed release and limits outside the checkout, **when** I run `./factory deploy` without an agent or model, **then** the pipeline receives one submission for that request. I see the request ID even if the reply is lost. A successful reply identifies the target, release, reported outcome and next action. Acceptance alone is not a verified installation. The checkout cannot supply authority or override the binding.

[CLI test with simulated pipeline](../software/factory-deployment/command-tests/commands.feature) · tree `84513ed487e50a0f75ab908baf4753da9fa29531`. The fresh CLI sent just `deploy` and the selected ID. It displayed the ID, target, release and `accepted` with a direction to check status, not readiness. The synthetic service held the binding.

<a id="ac-3"></a>

### AC-3 — Distinguish refusal from failure to get an answer
- [x] **Given** the same setup but no operator authorization, **when** I run `./factory deploy`, **then** I see the pipeline’s refusal and what to do next. Nothing is provisioned. The command does not retry or bypass the refusal.

[CLI test with simulated pipeline](../software/factory-deployment/command-tests/commands.feature) · tree `84513ed487e50a0f75ab908baf4753da9fa29531`. With authorization absent at the service, the identical command returned a refusal and authorization guidance. One call reached the service; its installation counter stayed at zero.

<a id="ac-4"></a>

### AC-4 — Find the original request
- [x] **Given** the pipeline accepted my submission but its reply was lost, **when** I run `./factory status` in a fresh checkout with the same selection and no agent or model, **then** I see the original request’s outcome and next action. Status only reads the selected request. There is still just one submission.

[CLI test with simulated pipeline](../software/factory-deployment/command-tests/commands.feature) · tree `84513ed487e50a0f75ab908baf4753da9fa29531`. After a lost reply, status in a second fresh directory found the accepted record and directed the operator to monitor it, not resubmit. The only operations were deploy then status; the service counted one start.

<a id="ac-5"></a>

### AC-5 — Know what the pipeline established
- [x] **When** I run `./factory status`, **then** I can distinguish work in progress, verified results, failed checks, refusals and unknown outcomes. I can identify the target, release, reported resources, cost exposure or uncertainty, and the next safe action. Missing, incomplete or mismatched replies cannot count as success. A simulated result is clearly distinguished from a live one and cannot establish readiness.

[CLI test with simulated pipeline](../software/factory-deployment/command-tests/commands.feature) · tree `84513ed487e50a0f75ab908baf4753da9fa29531`. Status distinguished pending, running, verified, failed, refused and unknown simulated records, with resource references, known or unknown cost and next actions. Five unusable replies gave exit 1 instead of a report.

<a id="ac-6"></a>

### AC-6 — Stop on invalid input or missing setup
- [x] **When** I use an unsupported invocation or either command lacks its required setup, **then** no request is sent. I can distinguish incorrect usage from unavailable setup and see how to correct it. Errors do not print credentials or raw service responses.

[CLI test with simulated pipeline](../software/factory-deployment/command-tests/commands.feature) · tree `84513ed487e50a0f75ab908baf4753da9fa29531`. An override argument returned 2; either command without setup returned 1. No request reached the service. A raw service error did not appear in the output.

<a id="ac-7"></a>

### AC-7 — Recognize a repeated request
- [x] **Given** my selected request was already accepted, **when** I repeat `./factory deploy`, **then** the pipeline returns the original record without starting another installation. I see which target and release the record describes and that nothing new started.

[CLI test with simulated pipeline](../software/factory-deployment/command-tests/commands.feature) · tree `84513ed487e50a0f75ab908baf4753da9fa29531`. Repeating deploy for the selected ID identified the earlier target and release and reported nothing new started. The service counted one start.

<a id="ac-8"></a>

### AC-8 — Do not retry an uncertain submission
- [x] **When** I run `./factory deploy` and the pipeline reply is lost, **then** the command reports uncertainty, points me to `./factory status` and does not resubmit.

[CLI test with simulated pipeline](../software/factory-deployment/command-tests/commands.feature) · tree `84513ed487e50a0f75ab908baf4753da9fa29531`. Dropping the acceptance reply produced exit 1 with the request ID, an unknown outcome and a direction to check status. No automatic retry reached the service.

<a id="ac-9"></a>

### AC-9 — Use only the pipeline
- [x] **Given** no cloud credentials and no reusable pipeline credentials are available in the workspace, **when** I run `./factory deploy` or `./factory status`, **then** the command works through the configured pipeline alone. It neither contacts the cloud directly nor provisions resources itself.

[CLI test with simulated pipeline](../software/factory-deployment/command-tests/commands.feature) · tree `84513ed487e50a0f75ab908baf4753da9fa29531`. Both commands ran with a clean environment containing no credentials and with network sockets restricted to Unix sockets. The service received only the action and ID. This checks the client, not production infrastructure.

## Task packet
Target directory: software/factory-deployment/

Scope: command client of an external pipeline, not provisioning, authentication design, live verification or upgrades. Exercise the real commands against a separate local service with synthetic records and no live credentials. The service, not the checkout, must establish authority and bind requests to immutable inputs. These checks cannot demonstrate a cloud deployment or production enforcement.
