@offline @scb_lab_ac3
Feature: Diagnose available work after a line stop (laboratory AC-6)
  stories/evaluate-one-scb-problem-with-fabro-a78ab8d1-935f-4157-8f1a-e9b2b096e3e4.md#ac-6

  Background:
    Given the pinned catalog and controlled executable handoffs for "plain-doer"
    And the isolated fixture line reports a timeout with a usable snapshot

  Scenario: Withhold a diagnostic verdict if a different test ran despite matching totals
    Given the diagnostic handoff encounters "substituted execution"
    When the operator runs the isolated whole-problem fixture
    Then the run and CLI keep the line timeout as the primary stop
    And the retained diagnostic grade is "failed" with secondary failure "diagnostic grading"
    And the conflicting execution and verdict are retained without an archived submission
    And no later checkpoint starts

  Scenario Outline: Later failures do not replace the reported line timeout
    Given the diagnostic handoff encounters "<condition>"
    When the operator runs the isolated whole-problem fixture
    Then the run and CLI keep the line timeout as the primary stop
    And the retained diagnostic grade is "<evaluation>" with secondary failure "<stage>"
    And no later checkpoint starts

    Examples:
      | condition                | evaluation  | stage                |
      | invalid attempt evidence | not_started | attempt retention    |
      | grader failure           | failed      | diagnostic grading   |
      | archive failure          | valid       | submission archival  |
      | no failure               | valid       | none                 |
