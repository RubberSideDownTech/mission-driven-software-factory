@offline @scb_analysis_verdict_links
Feature: Follow the index's selected evidence during reconstruction
  AC-2 of stories/read-one-scb-trial-for-comparison-a317e417-5226-47ae-bd6e-f257804c82ac.md

  Scenario: Follow a symlink before resolving its parent to select the archived verdict
    Given an archived trial whose verdict link crosses a symlink and a parent directory, with different verdicts at both destinations
    When the analyst reconstructs the trial from its index
    Then the report contains the verdict reached through the symlink and not the other copy

  Scenario: Do not substitute a verdict when the selected link is dangling
    Given an archived trial whose verdict link crosses a dangling symlink, with another verdict at the normalized destination
    When the analyst reconstructs the trial from its index
    Then the report retains the dangling verdict link and marks it unavailable

  Scenario: Do not follow an escaping link into a sibling directory
    Given an archived trial whose selected verdict leads into a sibling directory sharing the trial's path prefix
    When the analyst reconstructs the trial from its index
    Then analysis identifies the escaping verdict link and publishes no report

  Scenario: Follow the indexed measurement and quality report instead of conventional copies
    Given a relocated v1 trial with different measurements in the indexed and conventional evidence directories
    And its indexed measurement links to a quality report that differs from the conventional copies
    When the analyst reconstructs the trial from its index
    Then the report contains the measurement reached through the indexed evidence link
    And the report contains the linked quality report's path and contents

  Scenario Outline: Reject a valid evaluation declared without a verdict reference
    Given a stopped v1 trial with a valid evaluation whose verdict reference is "<reference>"
    When the analyst reconstructs the trial from its index
    Then analysis identifies the missing verdict reference and publishes no report

    Examples:
      | reference |
      | omitted   |
      | null      |

  Scenario: Report an unavailable file at an indexed verdict link
    Given a stopped v1 trial with a valid evaluation whose verdict reference is "linked but unavailable"
    When the analyst reconstructs the trial from its index
    Then the stopped trial's report retains the verdict link and marks the file unavailable
