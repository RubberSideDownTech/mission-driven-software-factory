Feature: Check live cfgpipe readiness before starting a worker
  stories/check-scb-readiness-47b0d012-1439-4b38-91b9-d7d2ca01f258.md

  @ac-1
  Scenario: Discover the probe without running it
    Given a terminal without live SCB configuration
    When I invoke doctor with "--help"
    Then doctor exits 0 without running probes
    And doctor explains the isolated grade and its limits

  @ac-1
  Scenario: Reject an unexpected argument before probing
    Given a terminal without live SCB configuration
    When I invoke doctor with "--fix"
    Then doctor exits 2 without running probes

  @ac-3
  Scenario: Show all missing prerequisites
    Given a terminal without live SCB configuration
    When I invoke doctor with no arguments
    Then doctor reports all three blocked areas and exits 1

  @ac-3
  Scenario: A successful exit without grade evidence is not a working grader
    Given the live cfgpipe terminal
    And an executable that exits successfully without grading
    When I invoke doctor with no arguments
    Then only the grader check fails and doctor exits 1

  @ac-2
  Scenario: Check the live controller with the real isolated grader
    Given the live cfgpipe terminal
    When I invoke doctor with no arguments
    Then doctor reports the catalog, launcher and grade probes passed
    And doctor names what still needs operator confirmation
