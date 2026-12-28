@story-921f1526-f5cf-4da8-8b5d-54ef1c33b5c7
Feature: Find missing deployment prerequisites without deploying
  Background:
    Given a fresh checkout without Pi, a model or credentials
    And synthetic operator tools with passing results

  @ac-1
  Scenario: Discover the checks before setup
    When I run "./factory --help" without setup
    Then help explains one check, its limits and exit codes
    When I run "./factory doctor --help" without setup
    Then help explains one check, its limits and exit codes
    When I run "./factory doctor --deploy"
    Then the invocation is invalid
    And neither operator tool was invoked
    And the pipeline has received no requests

  @ac-1 @ac-4
  Scenario: Get setup instructions even before installing Bun
    Given the runtime is missing
    When I run "./factory --help" without setup
    Then help explains one check, its limits and exit codes
    When I run "./factory doctor"
    Then I see how to install Bun
    And neither operator tool was invoked
    And the pipeline has received no requests

  @ac-5
  Scenario: Retire the cloud option without running probes
    When I run "./factory doctor --cloud"
    Then the invocation is invalid
    And I am directed to run the single doctor command
    And neither operator tool was invoked
    And the pipeline has received no requests

  @ac-2 @ac-4
  Scenario: Inspect the selected project even when client settings are missing
    When I run "./factory doctor" without setup
    Then I see both missing settings and how to obtain them
    And operator checks pass for sample-lab in us-central1-a
    And only the expected read-only probes were made
    And the pipeline has received no requests

  @ac-2 @ac-4
  Scenario: A plain file is not a pipeline socket
    Given the pipeline path points to a regular file
    When I run "./factory doctor"
    Then I see a missing socket and how to fix it
    And only the expected read-only probes were made
    And the pipeline has received no requests

  @ac-2 @ac-4
  Scenario: One invocation covers both local and operator checks
    When I run "./factory doctor"
    Then local settings pass without claiming the service is reachable
    And operator checks pass for sample-lab in us-central1-a
    And all prerequisite checks pass without granting authorization
    And the report identifies unchecked deployment conditions
    And only the expected read-only probes were made
    And the pipeline has received no requests

  @ac-2 @ac-4
  Scenario Outline: Distinguish known problems from missing evidence
    Given the operator tools report "<condition>"
    When I run "./factory doctor"
    Then I see "<result>" for "<check>" with guidance containing "<fix>" and exit <code>
    And the pipeline has received no requests

    Examples:
      | condition        | result  | check              | fix                        | code |
      | no account       | MISSING | Account            | sign in                    | 1    |
      | no project       | MISSING | project            | select                     | 1    |
      | no zone          | MISSING | compute/zone       | select                     | 1    |
      | billing disabled | MISSING | Billing            | link                       | 3    |
      | billing denied   | UNKNOWN | Billing            | visibility                 | 1    |
      | API disabled     | MISSING | Compute Engine API | enable                     | 1    |
      | bad services     | UNKNOWN | Compute Engine API | access                     | 1    |
      | zone down        | MISSING | Zone availability  | another zone               | 3    |
      | disconnected     | MISSING | Tailscale          | connect                    | 3    |
      | bad status       | UNKNOWN | Tailscale          | check tailscale status      | 1    |

  @ac-2 @ac-4
  Scenario: Neither operator tool is installed
    Given only the runtime is on PATH
    When I run "./factory doctor"
    Then I see "MISSING" for "Google Cloud CLI" with guidance containing "install gcloud" and exit 1
    And I see "UNKNOWN" for "Account, project, compute/zone, billing, Compute Engine API and zone availability" with guidance containing "check again" and exit 1
    And I see "MISSING" for "Tailscale CLI" with guidance containing "install tailscale" and exit 1
    And I see "UNKNOWN" for "Tailscale connection" with guidance containing "check again" and exit 1

  @ac-3 @ac-4
  Scenario: Check local settings but avoid operator login in the identified devcontainer
    Given the repository devcontainer identifies itself
    When I run "./factory doctor"
    Then local settings pass without claiming the service is reachable
    And I see "UNKNOWN" for "GCP checks blocked" with guidance containing "outside the devcontainer" and exit 1
    And I see "UNKNOWN" for "Tailscale check blocked" with guidance containing "outside the devcontainer" and exit 1
    And neither operator tool was invoked
    And the pipeline has received no requests

  @ac-3 @ac-4
  Scenario: Blocked checks keep the report incomplete even when other problems are known
    Given the repository devcontainer identifies itself
    When I run "./factory doctor" without setup
    Then I see "MISSING" for "Request ID" with guidance containing "obtain" and exit 1
    And I see "UNKNOWN" for "GCP checks blocked" with guidance containing "outside the devcontainer" and exit 1
    And neither operator tool was invoked
    And the pipeline has received no requests
