@offline @scb_lab_ac3 @ac-3
Feature: Stop before advancing on a missing grade or worker release
  stories/run-scb-through-fabro-5e67344e-74b3-4d7a-941e-dd25882b849e.md#ac-3

  Scenario Outline: Do not select failed or unreleased work
    Given the pinned catalog and controlled executable handoffs for "plain-doer"
    And the isolated fixture line reports a timeout with a usable snapshot
    And the diagnostic handoff encounters "no failure"
    And the controlled workers encounter "<condition>"
    When the operator runs the isolated whole-problem fixture
    Then the controller retains the attempt but selects no verdict because of "<condition>"
    And no later checkpoint starts

    Examples:
      | condition                       |
      | installation failed             |
      | missing verdict                 |
      | degraded AST-Grep scan          |
      | grader cleanup unconfirmed      |
      | doer cleanup unconfirmed        |
      | diagnostic cleanup unconfirmed  |
