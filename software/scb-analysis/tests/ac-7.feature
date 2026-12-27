@offline @scb_analysis_ac2 @scb_analysis_ac7
Feature: Count time and usage once
  AC-2, AC-6 and AC-7 of stories/read-one-scb-trial-for-comparison-a317e417-5226-47ae-bd6e-f257804c82ac.md

  Background:
    Given a relocated "diagnostic grade" v1 trial with indexed attempt and measurement evidence
    And the first checkpoint has two API implementations and two grader attempts plus stage, dump and inspection copies
    And the diagnostic checkpoint has a non-Fabro subscription attempt with no observed effort

  Scenario: Trace retries separately from copies, without turning subscription usage into API cost
    When the analyst runs "scb analyze --run ./trial --output ./analysis"
    Then the first checkpoint accounts for both implementations once at 300 ms and 0.75 API dollars
    And the two graders there used 70 ms, 32 input tokens and 0.50 API dollars before another 10 ms of diagnostic grading
    And the analyst sees the alternate line's common evidence and native link without using vendor totals
    And the three implementations took 350 ms with 60 input tokens but unknown reasoning, cost and controller time
    And reconstruction leaves the retained package unchanged and starts no external tools

  Scenario Outline: Suppress ambiguous totals without losing the independent role or the evidence
    Given the trial has "<defect>"
    When the analyst runs "scb analyze --run ./trial --output ./analysis"
    Then "<role>" totals are unavailable with a checkpoint gap and the other role remains countable
    And reconstruction leaves the retained package unchanged and starts no external tools

    Examples:
      | defect                                        | role           |
      | a repeated indexed attempt                    | implementation |
      | one implementation run at two checkpoints     | implementation |
      | a mismatched common attempt                   | implementation |
      | a missing retry record                        | implementation |
      | a missing implementation run ID               | implementation |
      | no indexed implementations for completed work | implementation |
      | a billed grader with no run ID                | grading        |
      | a repeated grading run                        | grading        |
      | the wrong measurement checkpoint              | grading        |
      | a missing measurement                         | grading        |
      | an empty grader list for a valid grade        | grading        |

  Scenario: A missing result is not an unattempted checkpoint
    Given checkpoint one's result is missing but its files remain
    When the analyst runs "scb analyze --run ./trial --output ./analysis"
    Then both run totals are unavailable while diagnostic usage and the unattempted checkpoint remain distinct
    And reconstruction leaves the retained package unchanged and starts no external tools

  Scenario: Legacy gaps and invalid counts do not erase known zeros or independent observations
    Given a legacy attempt lacks model and billing evidence and has a fractional input count
    When the analyst runs "scb analyze --run ./trial --output ./analysis"
    Then legacy gaps are explicit despite a recorded zero charge and the controller duration is independent
    And reconstruction leaves the retained package unchanged and starts no external tools
