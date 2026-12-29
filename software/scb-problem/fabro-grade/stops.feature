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

  @lab-ac-4 @lab-ac-7 @lab-ac-13
  Scenario Outline: A grading deadline preserves written evidence without selecting a result
    # Laboratory AC-4, AC-7, AC-13: stories/evaluate-one-scb-problem-with-fabro-a78ab8d1-935f-4157-8f1a-e9b2b096e3e4.md
    Given a controlled evaluator that stalls during "<stage>" after writing its guard audit and test report
    When the grading supervisor enforces the deadline and the analyst receives the incomplete package
    Then the audit and test report survive as diagnostics without a selected verdict
    And the diagnostic native verdict is "<state>"

    Examples:
      | stage                    | state       |
      | native evaluation        | not written |
      | environment verification | retained    |
      | cleanup after rejection  | retained    |
      | incomplete audit copy    | retained    |
      | incomplete rejected copy | retained    |
      | incomplete verified copy | retained    |
