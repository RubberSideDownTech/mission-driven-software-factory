@offline @scb_lab_help
Feature: Discover the laboratory commands (laboratory AC-1)
  stories/evaluate-one-scb-problem-with-fabro-a78ab8d1-935f-4157-8f1a-e9b2b096e3e4.md#ac-1

  Background:
    Given an operator with no credentials, operational configuration, or task files

  Scenario: Find all commands from the top-level help
    When the operator runs "scb --help"
    Then help exits successfully without starting work or writing files
    And the command list explains these choices:
      | command   | purpose                                                            |
      | doctor    | Check live cfgpipe prerequisites without starting a doer.           |
      | problems  | List supported problems and checkpoint counts.                       |
      | implement | Produce one implementation with a selected assembly line.           |
      | evaluate  | Grade supplied source against one checkpoint.                        |
      | run       | Conduct a whole experiment for one problem with one assembly line.   |
      | analyze   | Reconstruct a report from a retained experiment.                     |

  Scenario Outline: Find a laboratory command's inputs and example without starting it
    When the operator runs "scb <command> --help"
    Then help exits successfully without starting work or writing files
    And help explains the purpose "<purpose>"
    And help advertises usage "<usage>"
    And help shows the example "<example>"
    And help describes the result "<result>"

    Examples:
      | command   | purpose                                                  | usage                                                                                                    | example                                                                                                             | result                            |
      | problems  | List supported problems and checkpoint counts             | scb problems                                                                                             | scb problems                                                                                                        | prints to stdout                  |
      | implement | Produce one implementation for the selected checkpoint    | scb implement --problem <id> --checkpoint <n> --assembly-line <id> --source <dir> --output <dir>           | scb implement --problem eve_jump_planner --checkpoint 1 --assembly-line plain-doer --source ./empty --output ./cp1    | <output>/source/                  |
      | evaluate  | Grade supplied source against one checkpoint               | scb evaluate --problem <id> --checkpoint <n> --source <dir> --output <dir>                                 | scb evaluate --problem eve_jump_planner --checkpoint 1 --source ./cp1/source --output ./grade1                       | Measurements and grading evidence |
      | run       | Conduct a whole experiment for one problem                 | scb run --problem <id> --assembly-line <id> --output <dir>                                                 | scb run --problem eve_jump_planner --assembly-line plain-doer --output ./trial                                       | <output>/problem-run.json         |

  Scenario: Learn that listing problems requires no arguments
    When the operator runs "scb problems --help"
    Then help exits successfully without starting work or writing files
    And help explains that listing problems requires no arguments

  Scenario: Learn what must be supplied to implement one checkpoint
    When the operator runs "scb implement --help"
    Then help exits successfully without starting work or writing files
    And help describes these inputs as required with no defaults:
      | input                | meaning                                                                                                                        |
      | --problem <id>       | Problem ID; see `scb problems` for IDs and checkpoint counts.                                                                   |
      | --checkpoint <n>     | One-based checkpoint number within the selected problem.                                                                        |
      | --assembly-line <id> | Choose a compatible line from the repository catalog: software/available-assembly-lines/catalog.json (relative to the repository root). |
      | --source <dir>       | Readable starting source directory, which may be empty.                                                                         |
      | --output <dir>       | New or empty directory for retained results.                                                                                     |

  Scenario: Learn what must be supplied to grade one checkpoint
    When the operator runs "scb evaluate --help"
    Then help exits successfully without starting work or writing files
    And help describes these inputs as required with no defaults:
      | input            | meaning                                                                      |
      | --problem <id>   | Problem ID; see `scb problems` for IDs and checkpoint counts.                  |
      | --checkpoint <n> | One-based checkpoint number within the selected problem.                     |
      | --source <dir>   | Readable directory of files to grade; any origin is allowed.                  |
      | --output <dir>   | New or empty directory for retained results.                                  |

  Scenario: Learn what must be supplied to run an entire problem
    When the operator runs "scb run --help"
    Then help exits successfully without starting work or writing files
    And help describes these inputs as required with no defaults:
      | input                | meaning                                                                                                                        |
      | --problem <id>       | Problem ID; see `scb problems` for IDs and checkpoint counts.                                                                   |
      | --assembly-line <id> | Choose a compatible line from the repository catalog: software/available-assembly-lines/catalog.json (relative to the repository root). |
      | --output <dir>       | New or empty directory for retained results.                                                                                     |

  Scenario Outline: Ask for help on the example before providing its operational prerequisites
    When the operator runs "<example> --help"
    Then help exits successfully without starting work or writing files
    And help shows the example "<example>"

    Examples:
      | example                                                                                                             |
      | scb problems                                                                                                        |
      | scb implement --problem eve_jump_planner --checkpoint 1 --assembly-line plain-doer --source ./empty --output ./cp1  |
      | scb evaluate --problem eve_jump_planner --checkpoint 1 --source ./cp1/source --output ./grade1                       |
      | scb run --problem eve_jump_planner --assembly-line plain-doer --output ./trial                                       |

  Scenario Outline: Distinguish the shipped v1 line from incompatible catalog entries
    When the operator runs "scb <command> --help"
    Then help exits successfully without starting work or writing files
    And help points to the repository assembly-line catalog "software/available-assembly-lines/catalog.json"
    And help identifies plain-doer as a compatible v1 line in the shipped catalog
    And help explains whether "<command>" can start work
    And help explains the v1 input and launcher requirements

    Examples:
      | command   |
      | implement |
      | run       |

  Scenario: Distinguish controlled orchestration from live execution
    When the operator runs "scb run --help"
    Then help exits successfully without starting work or writing files
    And help points to the repository assembly-line catalog "software/available-assembly-lines/catalog.json"
    And help explains the v1 input and launcher requirements
    And run help explains why the shipped example needs a trusted fixture configuration and does not grade
    And run help distinguishes optional targets from hard limits and separate resource controls (SCB limits AC-1)

  Scenario: Ask for analysis help without reading available run evidence
    Given readable run indexes in the working directory and in "./trial"
    When the operator runs "scb analyze --run ./trial --output ./analysis --help"
    Then help exits successfully without starting work or writing files
    And help shows the example "scb analyze --run ./trial --output ./analysis"
    And neither run index was read
