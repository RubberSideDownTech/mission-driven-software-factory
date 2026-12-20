@offline
Feature: Reject ambiguous laboratory requests (laboratory AC-14)
  stories/evaluate-one-scb-problem-with-fabro-a78ab8d1-935f-4157-8f1a-e9b2b096e3e4.md#ac-14

  Background:
    Given a preflight workspace with the pinned SCB configs and an empty readable source directory

  Scenario Outline: Help distinguishes invalid line selection from unavailable execution
    Given the preflight workspace has no configured local SCB catalog
    When the operator appends help to the advertised "<command>" example
    Then preflight help exits successfully without a configured catalog
    And preflight help for "<command>" distinguishes exit 2 from exit 1
    And preflight starts no worker or grader and creates no results

    Examples:
      | command   |
      | implement |
      | run       |

  Scenario Outline: Every advertised work input must be supplied explicitly
    When the operator requests "<command>" with "<flag>" and its value omitted
    Then preflight rejects the request with exit 2 and identifies "Missing required argument <flag>."
    And preflight starts no worker or grader and creates no results

    Examples:
      | command   | flag            |
      | implement | --problem       |
      | implement | --checkpoint    |
      | implement | --assembly-line |
      | implement | --source        |
      | implement | --output        |
      | evaluate  | --problem       |
      | evaluate  | --checkpoint    |
      | evaluate  | --source        |
      | evaluate  | --output        |
      | run       | --problem       |
      | run       | --assembly-line |
      | run       | --output        |

  Scenario Outline: Do not select a default even when a compatible line is available
    Given a compatible assembly line is listed in the preflight workspace
    When the operator requests "<command>" with "--assembly-line" and its value omitted
    Then preflight rejects the request with exit 2 and identifies "Missing required argument --assembly-line."
    And preflight starts no worker or grader and creates no results

    Examples:
      | command   |
      | implement |
      | run       |

  Scenario Outline: Reject invalid source, target or line choices and ambiguous run selections
    When the operator requests laboratory work with "<invocation>"
    Then preflight rejects the request with exit 2 and identifies '<problem>'
    And preflight starts no worker or grader and creates no results

    Examples:
      | invocation                                                                                                     | problem                         |
      | scb evaluate --problem eve_jump_planner --checkpoint 1 --source ./missing --output ./grade                      | Invalid --source                |
      | scb evaluate --problem eve_jump_planner --checkpoint 1 --source ./file --output ./grade                         | Invalid --source                |
      | scb evaluate --problem eve_jump_planner --checkpoint 1 --source ./closed --output ./grade                       | Invalid --source                |
      | scb evaluate --problem no_such_problem --checkpoint 1 --source ./empty --output ./grade                          | Unsupported --problem           |
      | scb evaluate --problem eve_jump_planner --checkpoint 4 --source ./empty --output ./grade                         | Unsupported --checkpoint 4     |
      | scb evaluate --problem eve_jump_planner --checkpoint 0 --source ./empty --output ./grade                         | Invalid --checkpoint            |
      | scb evaluate --problem eve_jump_planner --checkpoint 1-2 --source ./empty --output ./grade                       | Invalid --checkpoint            |
      | scb evaluate --problem eve_jump_planner --checkpoint 1 --source ./empty --output                                  | --output requires a value       |
      | scb implement --problem eve_jump_planner --checkpoint 1 --source ./empty --assembly-line incompatible --output ./cp1 | Incompatible --assembly-line |
      | scb run --problem eve_jump_planner --assembly-line incompatible --output ./trial                              | Incompatible --assembly-line    |
      | scb run --problem eve_jump_planner --assembly-line unknown-line --output ./trial                                | Unsupported --assembly-line     |
      | scb run --problem eve_jump_planner --assembly-line plain-doer --output ./trial --checkpoint 1-2                  | Unexpected argument "--checkpoint" |
      | scb run --problem eve_jump_planner --assembly-line plain-doer --output ./trial --assembly-line incompatible    | Supply --assembly-line exactly once |
      | scb run --problem eve_jump_planner --assembly-line plain-doer,incompatible --output ./trial                    | Invalid --assembly-line         |
      | scb implement --problem eve_jump_planner --checkpoint 1 --source ./empty --assembly-line plain-doer,incompatible --output ./cp1 | Invalid --assembly-line |
      | scb implement --problem eve_jump_planner --checkpoint 1 --source ./empty --assembly-line unknown-line --output ./cp1 | Unsupported --assembly-line "unknown-line" |

  Scenario Outline: Do not infer a compatible line when the catalog has none
    Given the preflight assembly-line catalog lists no compatible line
    When the operator requests laboratory work with "<invocation>"
    Then preflight rejects the request with exit 2 and identifies 'Unsupported --assembly-line "plain-doer"'
    And preflight starts no worker or grader and creates no results

    Examples:
      | invocation                                                                                                          |
      | scb implement --problem eve_jump_planner --checkpoint 1 --source ./empty --assembly-line plain-doer --output ./cp1   |
      | scb run --problem eve_jump_planner --assembly-line plain-doer --output ./trial                                       |

  Scenario: An empty source passes input validation even outside an offline grader
    When the operator requests laboratory work with "scb evaluate --problem eve_jump_planner --checkpoint 3 --source ./empty --output ./grade"
    Then evaluation reports an unavailable offline grader rather than invalid input
    And preflight starts no worker or grader and creates no results

  Scenario: Follow evaluate help without a previous implementation
    When the operator follows the advertised empty-source evaluation example
    Then evaluation reports an unavailable offline grader rather than invalid input
    And preflight starts no worker or grader and creates no results

  Scenario Outline: Selecting a compatible line does not bypass input validation
    Given a compatible assembly line is listed in the preflight workspace
    When the operator requests laboratory work with "<invocation>"
    Then preflight rejects the request with exit 2 and identifies '<problem>'
    And preflight starts no worker or grader and creates no results

    Examples:
      | invocation                                                                                                                | problem                                         |
      | scb run --problem no_such_problem --assembly-line fixture-line --output ./trial                                            | Unsupported --problem "no_such_problem"        |
      | scb implement --problem no_such_problem --checkpoint 1 --assembly-line fixture-line --source ./empty --output ./cp1      | Unsupported --problem "no_such_problem"        |
      | scb implement --problem eve_jump_planner --checkpoint 4 --assembly-line fixture-line --source ./empty --output ./cp1    | Unsupported --checkpoint 4 for --problem eve_jump_planner. |
      | scb implement --problem eve_jump_planner --checkpoint 0 --assembly-line fixture-line --source ./empty --output ./cp1    | Invalid --checkpoint "0"                      |
      | scb implement --problem eve_jump_planner --checkpoint 1-2 --assembly-line fixture-line --source ./empty --output ./cp1  | Invalid --checkpoint "1-2"                    |
      | scb implement --problem eve_jump_planner --checkpoint 1 --assembly-line fixture-line --source ./missing --output ./cp1  | Invalid --source "./missing"                  |
      | scb implement --problem eve_jump_planner --checkpoint 1 --assembly-line fixture-line --source ./file --output ./cp1     | Invalid --source "./file"                     |
      | scb implement --problem eve_jump_planner --checkpoint 1 --assembly-line fixture-line --source ./closed --output ./cp1   | Invalid --source "./closed"                   |

  Scenario: Accept empty starting source but report an unavailable compatible launcher
    Given a compatible assembly line is listed in the preflight workspace
    And the listed launcher is not executable
    When the operator requests laboratory work with "scb implement --problem eve_jump_planner --checkpoint 1 --source ./empty --assembly-line fixture-line --output ./cp1"
    Then preflight reports an unavailable launcher with exit 1
    And preflight starts no worker or grader and creates no results

  Scenario: Do not launch a compatible line whose launcher resolves outside the catalog
    Given a compatible assembly line is listed in the preflight workspace
    And the listed launcher resolves outside the catalog
    When the operator requests laboratory work with "scb implement --problem eve_jump_planner --checkpoint 1 --source ./empty --assembly-line fixture-line --output ./cp1"
    Then preflight reports an unavailable launcher with exit 1
    And preflight starts no worker or grader and creates no results

  Scenario: Accept a supported whole-problem request with an explicitly selected compatible line
    Given a compatible assembly line is listed in the preflight workspace
    When the operator requests laboratory work with "scb run --problem eve_jump_planner --assembly-line fixture-line --output ./trial"
    Then preflight reports that the request is valid but execution is unavailable
    And preflight starts no worker or grader and creates no results

  Scenario: A known problem with an unavailable pinned config is not an unsupported target
    Given the pinned tree still names the config for "eve_jump_planner" but its blob is unavailable
    When the operator requests laboratory work with "scb evaluate --problem eve_jump_planner --checkpoint 1 --source ./empty --output ./grade"
    Then preflight reports a pinned catalog failure for "eve_jump_planner" with exit 1
    And preflight starts no worker or grader and creates no results

  Scenario: Missing catalog access is not an unsupported target
    Given the preflight workspace has no configured local SCB catalog
    When the operator requests laboratory work with "scb evaluate --problem eve_jump_planner --checkpoint 1 --source ./empty --output ./grade"
    Then preflight reports an operational failure identifying SCBENCH_PROBLEMS_PATH
    And preflight starts no worker or grader and creates no results
