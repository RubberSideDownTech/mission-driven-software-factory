@offline @pinned-grader @scb_lab_ac3_pinned
Feature: Grade a catalog launcher's archived snapshot with the standalone grading pipeline
  AC-3 of stories/evaluate-one-scb-problem-with-fabro-a78ab8d1-935f-4157-8f1a-e9b2b096e3e4.md

  Scenario: Run all three Eve checkpoints offline with an archive-only launcher
    Given a pinned offline grader and a catalog launcher that returns only the verified Eve archive
    When the operator runs the whole Eve problem with that launcher in the pinned grader
    Then each launch receives its current task, all declared assets and only the preceding graded source
    And the run retains native SCB verdicts and quality reports for the archived files at all three checkpoints
    And offline analysis follows the retained native verdict links without running either stage again
