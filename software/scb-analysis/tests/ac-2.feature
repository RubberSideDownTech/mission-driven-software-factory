@offline @scb_analysis_ac2
Feature: Reconstruct one experiment without rerunning it
  AC-2 of stories/read-one-scb-trial-for-comparison-a317e417-5226-47ae-bd6e-f257804c82ac.md

  Scenario: Read the relocated archived trial without counting extra verdict copies
    Given a relocated archived trial with extra unselected verdict copies
    When the analyst runs "scb analyze --run ./trial --output ./analysis"
    Then report.json identifies the archive and shows the three planned checkpoints from their selected verdicts
    And reconstruction leaves the retained package unchanged and starts no external tools

  Scenario Outline: Read a relocated v1 package after the workers are gone
    Given a relocated "<case>" v1 trial with indexed attempt and measurement evidence
    When the analyst runs "scb analyze --run ./trial --output ./analysis"
    Then report.json identifies the "<status>" v1 run and follows its evidence in plan order
    And reconstruction leaves the retained package unchanged and starts no external tools

    Examples:
      | case                   | status   |
      | complete               | complete |
      | diagnostic grade       | stopped  |

  Scenario: Keep a linked partial evaluation as evidence, not a verdict
    Given a relocated "interrupted evaluation" v1 trial with indexed attempt and measurement evidence
    When the analyst runs "scb analyze --run ./trial --output ./analysis"
    Then report.json identifies the "stopped" v1 run and follows its evidence in plan order
    And the interrupted checkpoint retains the link to its readable partial evaluation without publishing it as a verdict
    And reconstruction leaves the retained package unchanged and starts no external tools

  Scenario: Do not read a verdict that resolves outside the package
    Given a relocated archived trial whose selected verdict links outside the package
    When the analyst runs "scb analyze --run ./trial --output ./analysis"
    Then analysis rejects the escaping evidence and does not publish a report
    And reconstruction leaves the retained package unchanged and starts no external tools

  Scenario: Do not write into the retained package through an output alias
    Given a relocated archived trial with an output alias into its retained files
    When the analyst runs "scb analyze --run ./trial --output ./analysis"
    Then analysis rejects the output alias before writing a report
    And reconstruction leaves the retained package unchanged and starts no external tools

  Scenario: Resolve parent directories after following operator path aliases
    Given a relocated archived trial and separate report destinations on either side of a directory alias
    When the analyst runs "scb analyze --run ../link/../trial --output ../link/../analysis"
    Then report.json identifies the archive and shows the three planned checkpoints from their selected verdicts
    And the report is written only at the destination reached through the alias
    And reconstruction leaves the retained package unchanged and starts no external tools

  Scenario: Do not guess where to write when a parent follows a missing directory
    Given a relocated archived trial and an empty analysis directory
    When the analyst runs "scb analyze --run ./trial --output ./missing/../analysis"
    Then analysis rejects the ambiguous output path without creating the missing directory or writing a report
    And reconstruction leaves the retained package unchanged and starts no external tools

  Scenario Outline: Reconstruct the available observations when a selected verdict is unreadable
    Given a relocated stopped v1 trial whose selected diagnostic verdict is "<condition>"
    When the analyst runs "scb analyze --run ./trial --output ./analysis"
    Then the report retains the unavailable diagnostic verdict link and the other readable observations
    And reconstruction leaves the retained package unchanged and starts no external tools

    Examples:
      | condition                        |
      | in an inaccessible directory     |
      | corrupt JSON                     |

  Scenario: An empty output directory that cannot be inspected prevents analysis
    Given a relocated archived trial and an empty output directory the analyst cannot inspect
    When the analyst runs "scb analyze --run ./trial --output ./analysis"
    Then analysis reports an operational failure and leaves the output empty
    And reconstruction leaves the retained package unchanged and starts no external tools
