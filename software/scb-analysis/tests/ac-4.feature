@offline @scb_analysis_ac4
Feature: Reconstruct correctness from retained verdicts
  AC-4 of stories/read-one-scb-trial-for-comparison-a317e417-5226-47ae-bd6e-f257804c82ac.md

  Scenario: Reconstruct the archived trial's correctness despite failing pytest exits
    Given the relocated eve_jump_planner archive and an extra unselected verdict copy
    When I reconstruct correctness with scb analyze
    Then the report shows strict test counts of 1/11, 6/19 and 10/31 in checkpoint order
    And it shows 0/3 strict, 0/3 isolated and 2/3 core checkpoint solves with full coverage and the problem not solved

  Scenario: Include executed tests whose spaced identifiers the collection parser omitted
    Given a relocated pinned verdict with two collected tests and three executed outcomes
    When I reconstruct correctness with scb analyze
    Then the analyst sees two collected tests, three outcomes and one execution outside the inventory
    And the extra failing test counts in the native score

  Scenario Outline: Do not use aggregate counts when the selected native evidence disagrees
    Given a relocated pinned verdict with two collected tests and three executed outcomes
    And the selected evidence has "<problem>"
    When I reconstruct correctness with scb analyze
    Then the analyst sees the selected verdict but no usable correctness because of "<reason>"

    Examples:
      | problem                                             | reason             |
      | an absent execution report                          | Execution report   |
      | a different collection hash                         | collection hash    |
      | a changed result with no change in totals           | test identity      |
      | an unexplained count                                | collection count   |
      | a different catalog revision                        | catalog revision   |
      | a different evaluator revision                      | evaluator revision |
      | a pinned run with no collection hash                | collection hash    |
      | a hash but no pinned run marker or execution report | Execution report   |

  Scenario: Report a fully passing trial as solved
    Given a relocated complete v1 trial with a fully passing normal verdict for every planned checkpoint
    When I reconstruct correctness with scb analyze
    Then the report shows all tests passed in each planned checkpoint with separate strict, isolated and core counts
    And all three checkpoints earn strict, isolated and core solve credit and the whole problem is solved

  Scenario: Read diagnostic and unavailable grades without shrinking the planned population
    Given a relocated stopped v1 trial with normal, diagnostic, interrupted, missing, inconsistent and unattempted grades
    When I reconstruct correctness with scb analyze
    Then the report distinguishes normal and diagnostic counts, unavailable counts and an observed zero
    And it shows solve rates over the full plan with normal and diagnostic coverage counted separately

  Scenario Outline: Withhold solve credit when the purpose of a passing timeout grade is unknown
    Given a relocated stopped v1 trial whose timed-out checkpoint passed all tests but whose grading purpose is "<purpose>"
    When I reconstruct correctness with scb analyze
    Then the report shows the timeout grade's passing counts under unknown purpose
    And the unknown-purpose grade contributes to coverage but not to solve rates

    Examples:
      | purpose |
      | omitted |
      | null    |
