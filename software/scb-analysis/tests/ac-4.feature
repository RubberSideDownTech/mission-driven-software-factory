@offline @scb_analysis_ac4
Feature: Reconstruct correctness from retained verdicts
  AC-4 of stories/read-one-scb-trial-for-comparison-a317e417-5226-47ae-bd6e-f257804c82ac.md

  Scenario: Older aggregate counts remain usable without verifying individual test identities
    Given the relocated eve_jump_planner archive and an extra unselected verdict copy
    When I reconstruct correctness with scb analyze
    Then the report shows strict test counts of 1/11, 6/19 and 10/31 in checkpoint order
    And all three inventories are marked as not checked
    And it shows 0/3 strict, 0/3 isolated and 2/3 core checkpoint solves with full coverage and the problem not solved

  Scenario Outline: A test omitted from collection because its name contains a space still counts
    Given a pinned normal grade where both collected tests passed and the extra test <outcome>
    When I reconstruct correctness with scb analyze
    Then the analyst sees two collected tests, three outcomes and one execution outside the inventory
    And the strict result is <passes> of 3 tests passed and <solves> of 1 checkpoint solved

    Examples:
      | outcome | passes | solves |
      | failed  | 2      | 0      |
      | passed  | 3      | 1      |

  Scenario Outline: Do not use aggregate counts when the selected native evidence disagrees
    Given a pinned normal grade where both collected tests passed and the extra test failed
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
    Then the normal grade has 2 of 3 strict passes, the diagnostic has 2 of 2 and the empty grade has 0 of 0
    And interrupted, missing, inconsistent and unattempted grades have no counts
    And two normal grades and one diagnostic give 0 strict, 1 isolated and 1 core solve across all 7 checkpoints

  Scenario Outline: Withhold solve credit when the purpose of a passing timeout grade is unknown
    Given a relocated stopped v1 trial whose timed-out checkpoint passed all tests but whose grading purpose is "<purpose>"
    When I reconstruct correctness with scb analyze
    Then the report shows the timeout grade's passing counts under unknown purpose
    And the unknown-purpose grade contributes to coverage but not to solve rates

    Examples:
      | purpose |
      | omitted |
      | null    |
