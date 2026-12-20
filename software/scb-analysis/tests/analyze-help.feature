@scb_analysis_help
Feature: Discover analysis
  AC-1 of stories/read-one-scb-trial-for-comparison-a317e417-5226-47ae-bd6e-f257804c82ac.md
  The evidence path guidance also supports the relocated v1 handoff in AC-2.

  Scenario: Learn how to reconstruct a retained experiment without starting work
    Given no retained experiment, output directory, or credentials
    When I run "scb analyze --help"
    Then the command exits successfully
    And the help explains how to reconstruct a retained experiment
    And the help says the required run directory contains problem-run.json and the required output directory receives report.json
    And the help shows "scb analyze --run ./trial --output ./analysis" as an example
    And the help distinguishes run-relative report links from attempt-relative starting files and native evidence
    And no analysis output is created and no worker is started

  Scenario Outline: Asking for help does not read an available run index
    Given a readable run index at "<index>" and no output directory or credentials
    When I run "<invocation>"
    Then the command exits successfully
    And the run index is not read
    And no analysis output is created and no worker is started

    Examples:
      | index                    | invocation                                              |
      | ./problem-run.json       | scb analyze --help                                      |
      | ./trial/problem-run.json | scb analyze --run ./trial --output ./analysis --help    |
