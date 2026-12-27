@offline @lab-ac-2
Feature: Grade supplied files without a doer (laboratory AC-2)
  stories/evaluate-one-scb-problem-with-fabro-a78ab8d1-935f-4157-8f1a-e9b2b096e3e4.md#ac-2

  @pinned-grader
  Scenario: Grade the same submission at either selected checkpoint
    Given synthetic checkpoint-one files and a separate byte-for-byte copy in an offline grader
    When I request standalone grading with "--problem eve_jump_planner --checkpoint 1 --source ./cp1/source --output ./grade1"
    And I request standalone grading with "--problem eve_jump_planner --checkpoint 1 --source ./other --output ./repeat"
    And I request standalone grading with "--problem eve_jump_planner --checkpoint 2 --source ./cp1/source --output ./grade2"
    Then "./grade1" contains completed grading and scoring for checkpoint 1 with 11 collected tests
    And "./repeat" contains completed grading and scoring for checkpoint 1 with 11 collected tests
    And "./grade2" contains completed grading and scoring for checkpoint 2 with 19 collected tests
    And the two checkpoint-one verdicts describe the same tests and outcomes
    And each request starts only its requested checkpoint in the pinned evaluator
    And the grading setup and submission runs pass the offline write guard checks
    And each output identifies the selected target and retains the supplied files unchanged
    And no doer was launched

  @pinned-grader
  Scenario: A submission that passes no tests still receives a verdict
    Given independently authored files that produce no valid route in an offline grader
    When I request standalone grading with "--problem eve_jump_planner --checkpoint 1 --source ./cp1/source --output ./grade1"
    Then "./grade1" contains completed grading and scoring for checkpoint 1 with 11 collected tests
    And its verdict reports zero passing tests
    And each request starts only its requested checkpoint in the pinned evaluator
    And the grading setup and submission runs pass the offline write guard checks
    And each output identifies the selected target and retains the supplied files unchanged
    And no doer was launched

  @pinned-grader
  Scenario: Grade supplied files without an optional requirements file
    Given independently authored files that produce no valid route without a requirements file in an offline grader
    When I request standalone grading with "--problem eve_jump_planner --checkpoint 1 --source ./cp1/source --output ./grade1"
    Then "./grade1" contains completed grading and scoring for checkpoint 1 with 11 collected tests
    And its verdict reports zero passing tests
    And each request starts only its requested checkpoint in the pinned evaluator
    And the grading setup and submission runs pass the offline write guard checks
    And the native setup warning and guarded exit for the absent requirements file are retained
    And each output identifies the selected target and retains the supplied files unchanged
    And no doer was launched

  @pinned-grader
  Scenario: A guard that stops protecting submission execution cannot yield a grade
    Given synthetic checkpoint-one files and a separate byte-for-byte copy in an offline grader
    And the offline write guard cannot start uv after preflight
    When I request standalone grading with "--problem eve_jump_planner --checkpoint 1 --source ./cp1/source --output ./grade1"
    Then standalone grading reports a write guard failure rather than a grade
    And no doer was launched

  Scenario Outline: A missing target or unavailable snapshot is not a grade
    Given a workspace without a configured grader
    When I request standalone grading with "<arguments>"
    Then standalone grading rejects "<input>" without creating "./grade1"
    And no doer was launched

    Examples:
      | arguments                                                                                  | input                |
      | --problem eve_jump_planner --source ./cp1/source --output ./grade1                          | Missing required argument --checkpoint |
      | --problem eve_jump_planner --checkpoint 1 --source ./missing --output ./grade1              | Invalid --source                        |

  @pinned-grader
  Scenario: Follow a directory symlink before traversing its parent
    Given synthetic checkpoint-one files and a separate byte-for-byte copy in an offline grader
    And link points to the staging directory under elsewhere with both grade directories empty
    When I request standalone grading with "--problem eve_jump_planner --checkpoint 1 --source ./cp1/source --output ./link/../grade"
    Then only the grade directory under elsewhere receives the evaluation
    And no doer was launched

  Scenario: An existing grade is not overwritten
    Given a workspace without a configured grader
    And "./grade1" already contains evidence
    When I request standalone grading with "--problem eve_jump_planner --checkpoint 1 --source ./cp1/source --output ./grade1"
    Then standalone grading rejects the output and leaves the existing evidence intact

  Scenario: A valid request outside a configured grader does not run
    Given a workspace without a configured grader
    When I request standalone grading with "--problem eve_jump_planner --checkpoint 1 --source ./cp1/source --output ./grade1"
    Then standalone grading reports a missing offline environment without producing a grade
    And no doer was launched

  @pinned-grader
  Scenario: The benchmark grades an already initialized project despite the setup warning
    Given independently authored files that produce no valid route without a requirements file in an offline grader
    And the submission is already a Python project
    When I request standalone grading with "--problem eve_jump_planner --checkpoint 1 --source ./cp1/source --output ./grade1"
    Then "./grade1" contains completed grading and scoring for checkpoint 1 with 11 collected tests
    And its verdict reports zero passing tests
    And the grading setup and submission runs pass the offline write guard checks
    And the native setup warning and guarded exit for the absent requirements file are retained
    And the benchmark's project initialization warning is retained
    And all 11 invocations ran the supplied program to a successful exit in confirmed project environments
    And each output identifies the selected target and retains the supplied files unchanged
    And no doer was launched

  @pinned-grader
  Scenario: An existing project cannot excuse a dependency missing from the offline environment
    Given independently authored files that produce no valid route in an offline grader
    And the submission is already a Python project
    And the requirements file requests a dependency unavailable offline
    When I request standalone grading with "--problem eve_jump_planner --checkpoint 1 --source ./cp1/source --output ./grade1"
    Then the offline dependency failure prevents collection of a grade
    And the guard rejection and any native reports are retained for diagnosis
    And no doer was launched

  @pinned-grader
  Scenario: A dependency missing at program launch is not a failing solution
    Given independently authored files that produce no valid route without a requirements file in an offline grader
    And the submission declares an unavailable dependency only in its Python project
    When I request standalone grading with "--problem eve_jump_planner --checkpoint 1 --source ./cp1/source --output ./grade1"
    Then the unconfirmed project environment prevents collection of a grade
    And the guard rejection and any native reports are retained for diagnosis
    And the native evaluation and test report are available only for diagnosis
    And no doer was launched

  @pinned-grader
  Scenario: An explicit project selection uses the guarded copy with the submission's dependencies
    Given an offline Python project that exits with code 7 only after using its declared dependency
    When I request standalone grading with "--problem cfgpipe --checkpoint 1 --source ./cp1/source --output ./grade1"
    Then the benchmark grades the program failures with the explicitly selected environments confirmed
    And each output identifies the selected target and retains the supplied files unchanged
    And no doer was launched
