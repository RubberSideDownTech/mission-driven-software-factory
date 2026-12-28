@offline @scb_lab_ac3 @scb-limits
Feature: Distinguish SCB targets from limits (set-scb-experiment-limits c9cb5a9b, AC-2 through AC-6)
  These examples exercise the controller with controlled executable handoffs, not live workers.

  Background:
    Given the pinned catalog and controlled executable handoffs for "plain-doer"
    And the lab has isolated executable handoffs for timing controls

  Scenario: Keep a diagnostic grade under the selected limits (AC-2, AC-5, AC-6)
    Given the line will time out with a usable snapshot
    And the operator sets a 60 second doer and 1800 second grade limit
    And the operator selects elapsed targets and extra launcher overhead
    When the operator captures the settings shown before the first launch
    Then the run and CLI keep the line timeout as the primary stop
    And the retained diagnostic grade is "valid" with secondary failure "none"
    And the settings shown and retained before dispatch agree with both executable handoffs
    And no later checkpoint starts

  Scenario Outline: Refuse a bad setting without dispatch (AC-3)
    Given the operator supplies "<name>" as "<value>"
    When the operator runs the isolated whole-problem fixture
    Then the lab rejects "<name>" before launching either worker

    Examples:
      | name                       | value |
      | SCB_RUN_TARGET_SECONDS     | 0     |
      | SCB_DOER_LIMIT_SECONDS     | -1    |
      | SCB_GRADE_LIMIT_SECONDS    | 9m    |
      | SCB_GRADE_OVERHEAD_SECONDS | 599   |
      | SCB_RUN_LIMIT_SECONDS      |       |

  Scenario: A missed target does not change the grade or block the next checkpoint (AC-4, AC-6)
    Given the first implementation completes past the run and implementation targets
    And the next launcher exits without a result
    When the operator runs the isolated whole-problem fixture
    Then the original grade and positive deviations survive and checkpoint two starts on the graded source

  Scenario: Retain the plan and measured times on normal completion (AC-2, AC-4, AC-5, AC-6)
    Given the line completes every checkpoint with the selected experiment settings
    When the operator runs the isolated whole-problem fixture
    Then all three checkpoints retain their observed stage times and original limits

  Scenario: The remaining hard limit shortens execution but preserves disposal time (AC-5)
    Given the line will time out with a usable snapshot
    And the operator supplies "SCB_RUN_LIMIT_SECONDS" as "1100"
    When the operator runs the isolated whole-problem fixture
    Then the retained diagnostic grade is "valid" with secondary failure "none"
    And both workers get shortened limits with separate cleanup allowances

  Scenario: Do not start a worker when only overhead and cleanup fit (AC-5, AC-6)
    Given the operator supplies "SCB_RUN_LIMIT_SECONDS" as "1020"
    When the operator runs the isolated whole-problem fixture
    Then the lab accounts for every unattempted stage and the hard stop

  Scenario: A lost controller does not manufacture a grade, duration or failure (AC-2, AC-6)
    Given the line will time out with a usable snapshot
    And the operator sets a 60 second doer and 1800 second grade limit
    And the controller is interrupted while awaiting the diagnostic grade
    When the operator runs the interruptible fixture
    Then the frozen plan distinguishes a timed out doer from an interrupted diagnostic grade
    And no later checkpoint starts

  Scenario: Checkpoint one consumes the last available time for another launch (AC-5, AC-6)
    Given the first checkpoint consumes over two seconds of a 1023 second hard run limit
    When the operator runs the isolated whole-problem fixture
    Then the first grade remains valid but no time is available to launch checkpoint two safely
    And no later checkpoint starts

  Scenario: Catalog preparation cannot outlast the run limit and dispatch a worker (AC-5)
    Given a slow catalog check and a one second run limit
    When the operator runs the isolated whole-problem fixture
    Then catalog preparation stops at the hard limit before either worker starts

  Scenario Outline: A grading deadline is not a native test failure (AC-5, AC-6)
    Given the grader reports an enforced "<phase>" deadline during "<purpose>" grading
    When the operator runs the isolated whole-problem fixture
    Then the lab retains the "<phase>" deadline during "<purpose>" grading without a verdict
    And no later checkpoint starts

    Examples:
      | phase                  | purpose    |
      | installation           | normal     |
      | transfer               | diagnostic |
      | evaluation and scoring | normal     |
      | evaluation and scoring | diagnostic |
      | collection             | normal     |

  Scenario: The deployment check consumes the remaining time after planning (AC-2, AC-5, AC-6)
    Given the offline package checksum stalls under a two second run limit
    When the operator runs the isolated whole-problem fixture
    Then the lab retains the frozen settings and unstarted plan with a deployment deadline

  Scenario Outline: No target or spare time overrides an unconfirmed worker release (AC-5, Fabro AC-3)
    Given the operator requires disposal but the "<role>" release is unconfirmed
    When the operator runs the isolated whole-problem fixture
    Then the lab stops at the "<role>" release without selecting a grade or starting more work
    And no later checkpoint starts

    Examples:
      | role                              |
      | timed out doer before diagnosis   |
      | grader after a normal evaluation  |
