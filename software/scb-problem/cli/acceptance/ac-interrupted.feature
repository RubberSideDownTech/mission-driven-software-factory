@offline @scb_lab_ac3 @scb-interrupted
Feature: Read interrupted checkpoint evidence after relocation (laboratory AC-8, AC-9, AC-10, AC-13 and AC-15)
  stories/evaluate-one-scb-problem-with-fabro-a78ab8d1-935f-4157-8f1a-e9b2b096e3e4.md
  stories/read-one-scb-trial-for-comparison-a317e417-5226-47ae-bd6e-f257804c82ac.md (AC-2 and AC-6)
  These are controlled launcher and grader processes, not live workers.

  Background:
    Given the pinned catalog and controlled executable handoffs for "plain-doer"
    And the lab has isolated executable handoffs for timing controls

  Scenario: An interruption during input preparation does not advertise a missing attempt
    Given the controller is interrupted while staging the line inputs
    When the operator runs the interruptible fixture
    Then a fresh reader can repeat analysis after moving the stopped run
    And the started checkpoint identifies preparation but no dispatched attempt

  Scenario: The controller dies before the line returns a result
    Given the controller is interrupted during implementation before a result exists
    When the operator runs the interruptible fixture
    Then no later checkpoint starts
    And a fresh reader can repeat analysis after moving the stopped run
    And the indexed checkpoint retains the original and resolved inputs
    And the reader sees no grader attempts
    And the attempt has no observed line outcome, source, usage or duration

  Scenario: Files alone cannot complete interrupted diagnostic grading
    Given the controller is interrupted while awaiting the diagnostic grade
    When the operator runs the interruptible fixture
    Then no later checkpoint starts
    And a fresh reader can repeat analysis after moving the stopped run
    And the indexed checkpoint retains the original and resolved inputs
    And the interrupted measurement identifies the submitted snapshot and one pending grading attempt
    And the reader sees the reported timeout and no selected grade despite the result files

  Scenario: An apparent match after the launcher changed the supplied task is not evidence of the original input
    Given the launcher returns a matching attempt but has replaced its task text
    When the operator runs the isolated whole-problem fixture
    Then the controller refuses the changed input before diagnosis
    And no later checkpoint starts
    And a fresh reader can repeat analysis after moving the stopped run
    And the indexed checkpoint retains the original and resolved inputs
    And the replacement is distinct from the retained task

  Scenario: The retained submission changes while a diagnostic grade is in flight
    Given the grader returns a valid report but changes the submitted snapshot after copying it
    When the operator runs the isolated whole-problem fixture
    Then the original timeout stands and the changed submission prevents verdict selection
    And no later checkpoint starts
