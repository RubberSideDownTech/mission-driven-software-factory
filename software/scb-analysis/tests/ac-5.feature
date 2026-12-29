@scb_analysis_ac4 @scb_analysis_ac5
Feature: Reconstruct quality without treating a failed scan as zero (analysis AC-5)
  stories/read-one-scb-trial-for-comparison-a317e417-5226-47ae-bd6e-f257804c82ac.md#ac-5

  Background:
    Given a relocated complete v1 trial with a fully passing normal verdict for every planned checkpoint
    And each quality report covers four lines with one clone line and these measurements:
      | checkpoint | erosion | AST-Grep flagged lines | verbosity flagged lines | scan   |
      | 1          | 0.25    | 0                      | 1                       | valid  |
      | 2          | 0.50    | 1                      | 2                       | valid  |
      | 3          | 0.75    | 0                      | 1                       | failed |

  Scenario: A failed scan is not a measured zero
    When I reconstruct correctness with scb analyze
    Then only checkpoint three lacks AST-Grep and verbosity because its scan failed
    And the quality means and contributing checkpoint counts are:
      | metric    | mean  | count |
      | AST-Grep  | 0.125 | 2     |
      | verbosity | 0.375 | 2     |
      | clone     | 0.25  | 3     |
      | erosion   | 0.50  | 3     |

  Scenario: A measurement from another checkpoint cannot contribute twice (AC-3, AC-5, AC-7)
    Given the first checkpoint links to the second checkpoint's measurement
    When I reconstruct correctness with scb analyze
    Then the first checkpoint keeps its verdict and the linked evidence but has no quality or grading totals
    And the quality means and contributing checkpoint counts are:
      | metric    | mean  | count |
      | AST-Grep  | 0.25  | 1     |
      | verbosity | 0.50  | 1     |
      | clone     | 0.25  | 2     |
      | erosion   | 0.625 | 2     |
