@offline @scb_daytona_fixture_ac2
Feature: Grade the single allowlisted public checkpoint without a doer
  Offline integration slice of AC-2 in stories/evaluate-one-scb-problem-with-fabro-a78ab8d1-935f-4157-8f1a-e9b2b096e3e4.md

  Scenario: Retain a real failing grade from checkpoint 1 alone
    Given the synthetic submission staged for offline grading
    When the staged grade command runs in the isolated offline runner
    Then the pinned SCB CLI was called exactly once for eve_jump_planner checkpoint 1
    And the retrieved native evidence shows 11 collected tests with 0 passed and 11 failed
    And independent verification rejects wrong targets, wrong counts, and partial or mismatched reports
    And independent verification rejects a matching report pair that substitutes a Core test identity

  Scenario: Validate the scripted workflow without launching a worker
    Given the synthetic submission staged for offline grading
    When Fabro validates the staged fixture graph
    Then the scripted fixture graph passes validation without producing grading results
