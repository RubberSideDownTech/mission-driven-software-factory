@offline @scb_analysis_ac2 @scb_analysis_ac3
Feature: Check the exact indexed submission archive after relocation
  AC-2, AC-3 and AC-8 of stories/read-one-scb-trial-for-comparison-a317e417-5226-47ae-bd6e-f257804c82ac.md
  Archive checks compare bytes, not source continuity between checkpoints.

  Scenario Outline: Check only the indexed files and identify gaps separately from native results
    Given a relocated archived trial with extra unselected verdict copies
    And the second checkpoint has "<case>" and an unindexed intact copy
    When the analyst runs "scb analyze --run ./trial --output ./analysis"
    Then the analyst sees "<state>" for the second submission because of "<reason>"
    And the report names every unverified submission without changing the recorded test counts
    And reconstruction leaves the retained package unchanged and starts no external tools

    Examples:
      | case                         | state       | reason                |
      | the original files           | matched     | matching bytes        |
      | a large matching archive     | matched     | matching bytes        |
      | an uppercase checksum        | unavailable | malformed checksum    |
      | no final newline             | unavailable | malformed checksum    |
      | one changed archive byte     | mismatch    | SHA-256 mismatch      |
      | a changed linked archive elsewhere and intact conventional files | mismatch | SHA-256 mismatch |
      | a changed linked checksum elsewhere and intact conventional files | mismatch | SHA-256 mismatch |
      | another valid digest         | mismatch    | SHA-256 mismatch      |
      | a checksum for another name  | unavailable | malformed checksum    |
      | a missing checksum file      | unavailable | checksum              |
      | a missing archive file       | unavailable | archive               |
      | an unindexed checksum        | unavailable | checksum              |
      | neither link                 | unavailable | archive and checksum  |

  Scenario: An interrupted trial has no submission to check for its unattempted checkpoint
    Given a relocated "diagnostic grade" v1 trial with indexed attempt and measurement evidence
    When the analyst runs "scb analyze --run ./trial --output ./analysis"
    Then both normal and diagnostic archives match and no archive is expected for unattempted work
    And reconstruction leaves the retained package unchanged and starts no external tools

  Scenario Outline: Do not open submission evidence outside the relocated trial
    Given a relocated archived trial with extra unselected verdict copies
    And an indexed "<file>" resolves outside the retained package
    When the analyst runs "scb analyze --run ./trial --output ./analysis"
    Then analysis rejects the escaping evidence and does not publish a report
    And reconstruction leaves the retained package unchanged and starts no external tools

    Examples:
      | file       |
      | submission |
      | digest     |
