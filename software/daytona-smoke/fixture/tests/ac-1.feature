@offline @daytona_fixture_ac1
Feature: Prepare and verify the deterministic transfer fixture (S1 AC-1)

  Scenario: The staged fixture produces one verifiable public artifact offline
    Given only the transfer graph and workflow staged in a fresh local directory
    When the operator validates the graph offline and executes its transfer stage locally
    And copies the artifact into a separate retrieval directory
    Then the stage has produced only output.txt containing hello followed by one LF
    And the verifier accepts the retrieved copy

  Scenario Outline: A retrieved result must be an intact regular file
    Given the expected retrieval path is "<condition>"
    When the operator verifies that path
    Then the verifier rejects the result

    Examples:
      | condition                  |
      | absent                     |
      | a symlink to a valid file  |
      | a file with altered bytes  |
