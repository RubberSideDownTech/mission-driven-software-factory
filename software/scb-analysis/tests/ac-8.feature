@offline @scb_analysis_ac8
Feature: Protect retained inputs and previous analysis reports
  AC-8 of stories/read-one-scb-trial-for-comparison-a317e417-5226-47ae-bd6e-f257804c82ac.md

  Scenario Outline: Require both directories before analyzing an archive
    Given a relocated archive and a previous analysis report
    When the analyst requests AC-8 analysis with "<arguments>"
    Then analysis rejects the invocation and identifies "<missing>" as required
    And the retained files and existing output are unchanged

    Examples:
      | arguments           | missing  |
      | --output ./analysis | --run    |
      | --run ./trial       | --output |

  Scenario Outline: Distinguish an unusable index from a stopped experiment
    Given a relocated archive whose index is "<condition>"
    When the analyst requests AC-8 analysis with "--run ./trial --output ./analysis"
    Then analysis reports that it cannot open problem-run.json
    And the retained files and existing output are unchanged

    Examples:
      | condition         |
      | missing           |
      | permission denied |
      | a directory       |

  Scenario Outline: Refuse to reuse an occupied output directory
    Given a relocated archive and an output directory containing "<entry>"
    When the analyst requests AC-8 analysis with "--run ./trial --output ./analysis"
    Then analysis rejects the nonempty output directory
    And the retained files and existing output are unchanged

    Examples:
      | entry         |
      | report.json   |
      | .analyst-note |

  Scenario Outline: Do not write into the retained archive under another spelling
    Given a relocated archive with an empty retained directory and aliases to retained files
    When the analyst requests AC-8 analysis with "--run ./trial-link --output <destination>"
    Then analysis rejects the destination because it resolves inside the retained run
    And the retained files and existing output are unchanged

    Examples:
      | destination        |
      | ./trial            |
      | ./trial/empty      |
      | ./output-link      |
      | ./bridge/../empty  |

  Scenario: Missing evidence does not prevent analysis of a readable stopped run
    Given a relocated stopped v1 trial with a readable normal verdict and missing diagnostic evidence
    When the analyst requests AC-8 analysis with "--run ./trial --output ./analysis"
    Then analysis writes a report with the stop reason, readable grade and unavailable observations
    And only the new report is added
