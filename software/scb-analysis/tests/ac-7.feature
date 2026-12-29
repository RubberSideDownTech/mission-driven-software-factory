@offline @scb_analysis_ac2 @scb_analysis_ac7
Feature: Count time and usage once
  AC-2, AC-6 and AC-7 of stories/read-one-scb-trial-for-comparison-a317e417-5226-47ae-bd6e-f257804c82ac.md

  Background:
    Given a relocated "diagnostic grade" v1 trial with indexed attempt and measurement evidence
    And checkpoint one has these API attempts plus unindexed copies for staging, dumps and inspection:
      | role           | first ms | retry ms | first USD | retry USD | first input tokens | retry input tokens |
      | implementation | 100      | 200      | 0.25      | 0.50      | 10                 | 20                 |
      | grading        | 30       | 40       | 0.50      | 0.00      | 11                 | 21                 |
    And checkpoint two has a 50 ms subscription attempt with no observed effort and 10 ms of diagnostic grading

  Scenario: Trace retries separately from copies, without turning subscription usage into API cost
    Given checkpoint two records 30 input tokens in the common record but 999 in the vendor evidence
    When the analyst runs "scb analyze --run ./trial --output ./analysis"
    Then the first checkpoint accounts for both implementations once at 300 ms and 0.75 API dollars
    And the two graders there used 70 ms, 32 input tokens and 0.50 API dollars before another 10 ms of diagnostic grading
    And checkpoint two retains the native link but reports 30 input tokens and no comparable API cost
    And the three implementations took 350 ms with 60 input tokens but unknown reasoning, cost and controller time
    And reconstruction leaves the retained package unchanged and starts no external tools

  Scenario Outline: Stage overhead does not change attempt times or which attempt took longer
    Given the implementation and grading stages took 900 ms and 200 ms respectively
    And checkpoint one's builder times are set to <first> ms initially and <retry> ms on retry
    And the retry requested medium effort but recorded high effort
    When the analyst runs "scb analyze --run ./trial --output ./analysis"
    Then the initial attempt shows <first> ms and the retry shows <retry> ms
    And the retry shows medium requested effort and high observed effort
    And the first checkpoint accounts for both implementations once at 300 ms and 0.75 API dollars
    And the two graders there used 70 ms, 32 input tokens and 0.50 API dollars before another 10 ms of diagnostic grading
    And reconstruction leaves the retained package unchanged and starts no external tools

    Examples:
      | first | retry |
      | 100   | 200   |
      | 200   | 100   |

  Scenario Outline: Missing diagnostic time makes total grading time unknown, unlike a measured zero
    Given the diagnostic grading duration is now <duration>
    When the analyst runs "scb analyze --run ./trial --output ./analysis"
    Then grading took 70 ms at checkpoint one, <diagnostic> at checkpoint two and <total> overall
    And reconstruction leaves the retained package unchanged and starts no external tools

    Examples:
      | duration | diagnostic | total   |
      | missing  | unknown    | unknown |
      | 0 ms     | 0 ms       | 70 ms   |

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
