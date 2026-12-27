@scb_analysis_ac4 @scb_analysis_ac5
Feature: Reconstruct quality without treating a failed scan as zero (analysis AC-5)
  stories/read-one-scb-trial-for-comparison-a317e417-5226-47ae-bd6e-f257804c82ac.md#ac-5

  Scenario: Only compatible, measured values contribute to quality means
    Given a relocated complete v1 trial with a fully passing normal verdict for every planned checkpoint
    And three quality reports with a real zero, a flagged line, and a failed AST-Grep scan
    When I reconstruct correctness with scb analyze
    Then AST-Grep and verbosity exclude the failed scan but include the real zero
    And clone and erosion measurements remain available for all three grades

  Scenario: A measurement from another checkpoint cannot contribute twice (AC-3, AC-5, AC-7)
    Given a relocated complete v1 trial with a fully passing normal verdict for every planned checkpoint
    And three quality reports with a real zero, a flagged line, and a failed AST-Grep scan
    And the first checkpoint links to the second checkpoint's measurement
    When I reconstruct correctness with scb analyze
    Then the first checkpoint keeps its verdict and the linked evidence but has no quality or grading totals
    And only the correctly attributed quality values contribute to the means
