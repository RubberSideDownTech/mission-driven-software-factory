@live @fabro
Feature: Run a full cfgpipe experiment through Fabro
  stories/run-scb-through-fabro-5e67344e-74b3-4d7a-941e-dd25882b849e.md

  @ac-1 @ac-2 @ac-3 @ac-4
  Scenario: A clean terminal can dispatch separate workers and reconstruct all six grades after disposal
    Given a fresh devcontainer terminal with authorized Fabro access and an experiment budget
    When I run scb doctor
    Then the catalog, implementation launcher and isolated grading probes pass
    When I run scb run --problem cfgpipe --assembly-line plain-doer --output ./trial
    Then all six checkpoints have separate Daytona doers and script-only offline graders
    And the lab has a matching Fabro removal receipt and private dump for every worker
    When I run scb analyze --run ./trial --output ./analysis and repeat with a new destination
    Then both reports agree with all six native grades, quality reports and archived submissions
