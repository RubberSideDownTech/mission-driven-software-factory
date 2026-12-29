@offline @scb_analysis_ac2 @scb_analysis_ac3
Feature: Trace the first attempt's starting files to the preceding graded tree
  AC-2, AC-3 and AC-8 of stories/read-one-scb-trial-for-comparison-a317e417-5226-47ae-bd6e-f257804c82ac.md

  Scenario Outline: Compare the indexed trees in plan order, not a retry or the supplied assets
    Given a relocated "complete" v1 trial with indexed attempt and measurement evidence
    And checkpoint two has "<case>" with an intact retry and separate assets
    When the analyst runs "scb analyze --run ./trial --output ./analysis"
    Then the first attempt at checkpoint two has source continuity "<state>" from checkpoint one
    And the separate archive checks still match and the recorded test counts are unchanged
    And reconstruction leaves the retained package unchanged and starts no external tools

    Examples:
      | case                                | state       |
      | identical trees                     | matched     |
      | a changed starting byte             | mismatch    |
      | a changed graded byte               | mismatch    |
      | an extra empty directory            | mismatch    |
      | a changed executable bit            | mismatch    |
      | a link instead of a regular file    | mismatch    |
      | missing starting files              | unavailable |
      | no indexed graded tree              | unavailable |
      | a missing graded directory          | unavailable |
      | no indexed first attempt            | unavailable |
      | assets linked as starting files     | unavailable |
      | assets linked as graded source      | unavailable |
      | no first attempt record             | unavailable |
      | the wrong attempt identity          | unavailable |
      | a link back to the graded tree      | unavailable |
      | an unsafe link inside the source    | unavailable |

  Scenario: Do not follow graded source outside the retained package
    Given a relocated "complete" v1 trial with indexed attempt and measurement evidence
    And the graded tree for checkpoint one resolves outside the trial
    When the analyst runs "scb analyze --run ./trial --output ./analysis"
    Then analysis rejects the escaping evidence and does not publish a report
    And reconstruction leaves the retained package unchanged and starts no external tools

  Scenario: Report gaps without inventing a handoff to an unattempted checkpoint
    Given a relocated "diagnostic grade" v1 trial with indexed attempt and measurement evidence
    When the analyst runs "scb analyze --run ./trial --output ./analysis"
    Then the diagnostic attempt lacks prior source evidence and the last checkpoint has no handoff
    And reconstruction leaves the retained package unchanged and starts no external tools
