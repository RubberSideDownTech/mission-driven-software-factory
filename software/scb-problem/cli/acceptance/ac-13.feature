@offline @scb_lab_ac3
Feature: Stop a whole-problem run when its launcher exceeds the controller deadline
  Laboratory AC-13 of stories/evaluate-one-scb-problem-with-fabro-a78ab8d1-935f-4157-8f1a-e9b2b096e3e4.md

  Scenario: Do not select a launcher result left behind by a process that exceeds the deadline
    Given the pinned catalog and controlled executable handoffs for "plain-doer"
    And the fixture launcher publishes a timeout result but does not return
    When the operator runs the fixture with its launcher deadline
    Then the controller identifies the checkpoint and implementation deadline and retains the unselected result
    And the run records direct launcher cleanup without claiming external cleanup
    And neither grading nor a later checkpoint starts, even when the operator repeats the command against the retained trial
