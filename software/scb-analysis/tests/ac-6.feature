@offline @scb_analysis_ac6
Feature: Account for interrupted trials
  AC-6 of stories/read-one-scb-trial-for-comparison-a317e417-5226-47ae-bd6e-f257804c82ac.md

  Scenario: A completed archived trial with failing tests is not an interrupted trial
    Given the relocated AC-6 archive with three completed grades
    When the analyst opens the AC-6 report through scb analyze
    Then the archived run is complete with failing grades and no observed controller duration

  Scenario: A selected diagnostic pass does not turn a timeout into a solve (AC-4, AC-6)
    Given checkpoint one failed tests and checkpoint two timed out with a diagnostic file showing 19 of 19 passes
    And the index selects that file as a valid verdict
    When the analyst opens the AC-6 report through scb analyze
    Then checkpoint two keeps the timeout and a diagnostic grade of 19 out of 19
    And the stopped run has one normal grade and zero strict solves out of three planned checkpoints
    And the third checkpoint has not started and has no grade
    And missing measurements remain distinct from recorded zeros

  Scenario: The same passing file is not a verdict if evaluation was interrupted (AC-2, AC-4, AC-6)
    Given checkpoint one failed tests and checkpoint two timed out with a diagnostic file showing 19 of 19 passes
    And the index links to that file but records an interrupted evaluation
    When the analyst opens the AC-6 report through scb analyze
    Then checkpoint two keeps the timeout and the file link but has no diagnostic grade
    And the stopped run has one normal grade and zero strict solves out of three planned checkpoints
    And the third checkpoint has not started and has no grade
    And missing measurements remain distinct from recorded zeros

  Scenario Outline: The controller stopped without a validated line outcome
    Given a relocated evidence-split-01 package with a "<case>" launcher result
    When the analyst opens the AC-6 report through scb analyze
    Then the report keeps the controller reason and partial attempt evidence without a line outcome
    And the third checkpoint has not started and has no grade
    And missing measurements remain distinct from recorded zeros

    Examples:
      | case       |
      | deadline   |
      | missing    |
      | malformed  |
      | mismatched |

  Scenario: Reject a matching timeout result with an empty reason
    Given a relocated evidence-split-01 package with a matching v1 timeout result whose reason is empty
    When the analyst opens the AC-6 report through scb analyze
    Then the report keeps the controller reason and partial attempt evidence without a line outcome
    And the third checkpoint has not started and has no grade
    And missing measurements remain distinct from recorded zeros

  Scenario: Ignore a launcher result outside the relocated run
    Given a relocated evidence-split-01 package whose launcher result path leads outside the run
    When the analyst opens the AC-6 report through scb analyze
    Then the report keeps the controller reason and partial attempt evidence without a line outcome
    And the launcher result outside the run was not read
    And the third checkpoint has not started and has no grade
    And missing measurements remain distinct from recorded zeros

  Scenario Outline: Keep partial evidence when the launcher result cannot be reached
    Given a relocated evidence-split-01 package whose launcher result path is "<condition>"
    When the analyst opens the AC-6 report through scb analyze
    Then the report keeps the controller reason and partial attempt evidence without a line outcome
    And the third checkpoint has not started and has no grade
    And missing measurements remain distinct from recorded zeros

    Examples:
      | condition    |
      | looping      |
      | inaccessible |

  Scenario: An interrupted diagnostic evaluation retains partial evidence but no grade
    Given a relocated evidence-split-01 package whose diagnostic evaluation was interrupted
    When the analyst opens the AC-6 report through scb analyze
    Then the report shows the matching timeout and links to the interrupted evaluation without publishing a grade
    And the third checkpoint has not started and has no grade
