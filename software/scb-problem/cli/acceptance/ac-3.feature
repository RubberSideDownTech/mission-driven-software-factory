@offline @scb_lab_ac3
Feature: Supply one evaluator from a selected assembly line (laboratory AC-3)
  stories/evaluate-one-scb-problem-with-fabro-a78ab8d1-935f-4157-8f1a-e9b2b096e3e4.md#ac-3
  The catalog is pinned upstream input. The line and evaluator are controlled executables, not SCB grading.

  Scenario Outline: Complete the pinned plan with one explicitly selected fixture line
    Given the pinned catalog and controlled executable handoffs for "<line>"
    And the selected launcher uses "<paths>" relative result paths
    When the operator discovers problems and runs the whole problem with that line
    Then each current task and its declared assets reach only the selected line in order
    And each returned snapshot goes to the same evaluator before the next task, including after zero fixture passes
    And the relative entrypoint alias, directory alias and internal hard links survive evaluation and carry-forward
    And the retained trial can be analyzed without executing either fixture again
    And repeating the run cannot overwrite the retained trial

    Examples:
      | line           | paths        |
      | plain-doer     | ordinary     |
      | alternate-line | ordinary     |
      | plain-doer     | dot-prefixed |
      | alternate-line | embedded-dot |
      | plain-doer     | parent       |
      | alternate-line | symlink-parent |

  Scenario: Select another supported problem without running its whole plan
    Given the pinned catalog and controlled executable handoffs for "plain-doer"
    And the fixture evaluator will deliberately return an incomplete response on the first checkpoint
    When the operator discovers and selects "cfgpipe" for a whole-problem run
    Then the retained plan and first handoffs identify the selected problem and no later checkpoint starts

  Scenario Outline: Stop when a launch or evaluation does not supply the required handoff
    Given the pinned catalog and controlled executable handoffs for "plain-doer"
    And the selected fixture produces "<stop>" on checkpoint two
    When the operator discovers problems and runs the whole problem with that line
    Then the retained trial identifies "<stop>" and no later checkpoint starts

    Examples:
      | stop                                                |
      | a reported line timeout                             |
      | a reported line timeout with dot-prefixed paths     |
      | a result for a different attempt                     |
      | no launcher result                                   |
      | a malformed launcher result                          |
      | an incomplete fixture evaluation                     |
      | an absolute result snapshot path                     |
      | an escaping result evidence path                     |
      | a result path with a missing intermediate directory  |
      | a result path with a file as an intermediate directory |
      | a result symlink that leaves and reenters the attempt |

  Scenario Outline: Stop before evaluating a snapshot with unsafe links
    Given the pinned catalog and controlled executable handoffs for "plain-doer"
    And the selected fixture returns "<link>" on checkpoint two
    When the operator discovers problems and runs the whole problem with that line
    Then the run rejects "<link>" before evaluation without reading the external file or starting a later checkpoint

    Examples:
      | link                        |
      | an absolute symlink         |
      | an escaping symlink         |
      | a dangling symlink          |
      | a cyclic symlink chain      |
      | a cyclic directory alias    |
      | an external hard link       |

  Scenario: Configuring fixture paths alone does not enable execution
    Given the pinned catalog and controlled executable handoffs for "plain-doer"
    When the operator requests the whole run without enabling controlled execution
    Then the command reports execution unavailable without touching the output or calling the fixtures

  Scenario: Appended help does not execute a configured run
    Given the pinned catalog and controlled executable handoffs for "plain-doer"
    When the operator appends help to the configured whole run
    Then the command displays run help without touching the output or calling the fixtures
