@offline @plain-doer-ac-4
Feature: Identify what ran from retained evidence (plain-doer story ace5ea3d-da9d-4c18-bc75-e372868e8e75, AC-4)
  The launcher uses a controlled Fabro command process. Real Fabro only validates the graphs offline.

  Scenario Outline: A relocated attempt explains its outcome without a worker or the original input tree
    Given a private greeting-task request with <starting state>
    And a controlled Fabro command that <behavior>
    And the controlled command supplies execution observations and unsafe diagnostic text
    When the caller invokes the catalog launcher with only the attempt directory
    And the caller relocates the evidence package after worker disposal
    Then the retained common attempt identifies the <outcome> outcome, inputs and available source
    And its linked Fabro record identifies the workflow, configuration and what Fabro reported
    And the package distinguishes screened runtime observations from unavailable or rejected observations
    And the evidence distinguishes offered tools from calls and requested effort from observed effort
    And execution evidence starts before the workflow runs and excludes unsafe diagnostics

    Examples:
      | starting state     | behavior                | outcome   |
      | starting files     | completes the workflow  | completed |
      | null startingFiles | fails the workflow      | failed    |
      | starting files     | does not finish waiting | timed_out |

  Scenario: Relocated evidence preserves the reported prompt formatting and distinguishes offered tools from calls
    Given a private greeting-task request with starting files
    And a controlled Fabro command that completes the workflow
    And the controlled command supplies execution observations and unsafe diagnostic text
    And the controlled session reports two trailing newlines and calls shell_command but not update_plan
    When the caller invokes the catalog launcher with only the attempt directory
    And the caller relocates the evidence package after worker disposal
    Then the retained common attempt identifies the completed outcome, inputs and available source
    And its linked Fabro record identifies the workflow, configuration and what Fabro reported
    And the package distinguishes screened runtime observations from unavailable or rejected observations
    And the evidence distinguishes offered tools from calls and requested effort from observed effort
    And execution evidence starts before the workflow runs and excludes unsafe diagnostics

  Scenario: A failed workflow retains complete doer observations before an oversized event
    Given a private greeting-task request with starting files
    And a controlled Fabro command that fails the workflow
    And the controlled command supplies execution observations and unsafe diagnostic text
    And a valid doer session precedes an event exceeding the output limit
    When the caller invokes the catalog launcher with only the attempt directory
    And the caller relocates the evidence package after worker disposal
    Then the retained common attempt identifies the failed outcome, inputs and available source
    And its linked Fabro record identifies the workflow, configuration and what Fabro reported
    And the package distinguishes screened runtime observations from unavailable or rejected observations
    And the evidence distinguishes offered tools from calls and requested effort from observed effort
    And execution evidence starts before the workflow runs and excludes unsafe diagnostics

  Scenario: A controller interruption leaves available doer observations and diagnostics readable
    Given a private greeting-task request with starting files
    And a controlled Fabro command that completes the workflow
    And the controlled command supplies execution observations and unsafe diagnostic text
    And the controller is interrupted while waiting after the worker reports doer observations
    When the caller invokes the catalog launcher with only the attempt directory
    Then after worker disposal the caller can relocate and read the screened session, prompt, tools, usage and diagnostics without a final result

  Scenario: Fabro refusing to allocate a run leaves evidence of the attempted launch
    Given a private greeting-task request with starting files
    And a controlled Fabro command that completes the workflow
    And the controlled command supplies execution observations and unsafe diagnostic text
    And Fabro refuses this evidence attempt before allocating a run
    When the caller invokes the catalog launcher with only the attempt directory
    And the caller relocates the evidence package after worker disposal
    Then the retained common attempt identifies the failed outcome, inputs and available source
    And its linked Fabro record identifies the workflow, configuration and what Fabro reported
    And execution evidence starts before the workflow runs and excludes unsafe diagnostics
