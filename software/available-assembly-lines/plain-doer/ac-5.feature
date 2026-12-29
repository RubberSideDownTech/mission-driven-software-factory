@offline @plain-doer-ac-5
Feature: Use the agreed subscription configuration (plain-doer story ace5ea3d-da9d-4c18-bc75-e372868e8e75, AC-5)
  The controlled Fabro process exercises the launcher's configuration and refusal handling. It does not authenticate or verify billing.

  Scenario: A compatible dedicated registration is sufficient without any alternate environment
    Given a private greeting-task request with starting files
    And the caller uses a UUID-named attempt directory
    And a controlled Fabro command that completes the workflow
    And the caller environment contains a synthetic OpenAI API key
    When the caller invokes the catalog launcher with only the attempt directory
    Then Fabro was called from private non-Git staging with only the selected one-doer workflow
    And the staged workflow and configuration declare no host hooks
    And the staged configuration requests openai-codex/gpt-6-sol at medium effort with no model fallbacks
    And the launcher starts only the explicitly titled run after recording its ID and inspecting its submitted configuration
    And the launcher automatically leaves a matching completed v1 result with retained evidence and a link to retrievable source

  Scenario Outline: Another registration cannot substitute for the dedicated environment
    Given a private greeting-task request with starting files
    And a controlled Fabro command that completes the workflow
    And only an unrelated smoke environment is registered and Fabro returns <refusal>
    When the caller invokes the catalog launcher with only the attempt directory
    Then the launcher reports <diagnosis> without selecting a substitute or starting a run
    And the declared inputs remain unchanged

    Examples:
      | refusal                                  | diagnosis                          |
      | the exact missing-environment error      | the missing dedicated registration |
      | the exact environment_not_found code     | the missing dedicated registration |
      | an unclassified not-found error          | a generic creation refusal         |
      | text that only mentions environment_not_found | a generic creation refusal    |

  Scenario: A subscription refusal ends the attempt without starting another run
    Given a private greeting-task request with starting files
    And a controlled Fabro command that completes the workflow
    And the caller environment contains a synthetic OpenAI API key
    And the controlled Fabro command refuses to start the run because subscription access is unavailable
    When the caller invokes the catalog launcher with only the attempt directory
    Then the staged configuration requests openai-codex/gpt-6-sol at medium effort with no model fallbacks
    And the launcher starts only the explicitly titled run after recording its ID and inspecting its submitted configuration
    And the launcher retains a matching failed result without retrying or exposing the authentication diagnostic
    And the declared inputs remain unchanged

  Scenario Outline: An unusable preparation reply cannot authorize a start
    Given a private greeting-task request with starting files
    And a controlled Fabro command that completes the workflow
    And the controlled Fabro preparation <reply>
    When the caller invokes the catalog launcher with only the attempt directory
    Then the launcher retains a matching preparation failure without starting a run or exposing the reply
    And the declared inputs remain unchanged

    Examples:
      | reply                          |
      | returns an invalid version ID  |
      | returns malformed JSON         |
      | returns an invalid run ID      |
      | returns multiple runs          |
      | returns a mismatched version   |
      | returns an already running run |
      | returns a duplicate reply      |

  Scenario Outline: An unconfirmed submitted configuration cannot start a worker
    Given a private greeting-task request with starting files
    And a controlled Fabro command that completes the workflow
    And the controlled pre-start inspection <observation>
    When the caller invokes the catalog launcher with only the attempt directory
    Then the launcher retains the run ID and a matching failure without starting the run or exposing the inspection
    And the declared inputs remain unchanged

    Examples:
      | observation                         |
      | inherits a paid fallback            |
      | uses a different model provider     |
      | uses a different model name         |
      | uses non-medium reasoning effort    |
      | omits reasoning effort              |
      | reports a different run ID          |
      | reports a different run spec ID     |
      | reports a different workflow version |
      | changes the doer timeout             |
      | reports the run as already running  |
      | reports a workspace target          |
      | returns multiple inspected runs     |
      | returns non-JSON output             |

  Scenario Outline: An incompatible dedicated registration cannot start a worker
    Given a private greeting-task request with starting files
    And a controlled Fabro command that completes the workflow
    And the controlled pre-start inspection <observation>
    When the caller invokes the catalog launcher with only the attempt directory
    Then the launcher reports incompatible isolation for the dedicated registration and retains the run ID without starting
    And the declared inputs remain unchanged

    Examples:
      | observation                            |
      | uses a different environment provider  |
      | allows an outbound destination         |
      | injects environment variables          |
      | enables Fabro tools                    |
      | supplies an MCP server                 |
      | defines a hook                         |
      | keeps the sandbox                      |
      | leaves the sandbox running on terminal |
      | enables repository cloning             |
