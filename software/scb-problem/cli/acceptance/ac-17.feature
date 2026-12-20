@offline
Feature: Find a supported problem (laboratory AC-17)
  # stories/evaluate-one-scb-problem-with-fabro-a78ab8d1-935f-4157-8f1a-e9b2b096e3e4.md#ac-17

  Scenario: List the checkpoint counts available in the pinned catalog
    Given a local copy of the pinned SCB catalog with some problem configs unavailable
    When the operator requests problem discovery with "scb problems"
    Then the listing succeeds with the IDs and checkpoint counts of the available pinned configs, including eve_jump_planner with 3 checkpoints
    And the listing reports that unavailable configs were omitted
    And problem discovery does not launch a worker or grader

  Scenario: List available problems when a pinned tree names a missing config blob
    Given a local copy of the pinned SCB catalog with some problem configs unavailable
    And the pinned tree still names the forge config, but its blob is unavailable
    When the operator requests problem discovery with "scb problems"
    Then the listing succeeds with the IDs and checkpoint counts of the available pinned configs, including eve_jump_planner with 3 checkpoints
    And the listing reports that unavailable configs were omitted
    And problem discovery does not launch a worker or grader

  Scenario: Distinguish an unavailable catalog from a completed listing
    Given no local SCB catalog is configured for discovery
    When the operator requests problem discovery with "scb problems"
    Then discovery exits with an operational failure and explains how to supply the local catalog
    And problem discovery does not launch a worker or grader

  Scenario: A repository without the pinned revision cannot supply a listing
    Given a local Git repository without the pinned SCB catalog revision
    When the operator requests problem discovery with "scb problems"
    Then discovery exits with an operational failure identifying the pinned catalog revision
    And problem discovery does not launch a worker or grader

  Scenario: Reject an argument to problem discovery
    Given no local SCB catalog is configured for discovery
    When the operator requests problem discovery with "scb problems eve_jump_planner"
    Then discovery rejects the invocation because problem listing takes no arguments
    And problem discovery does not launch a worker or grader
