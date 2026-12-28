@story-ec157ad1-b3d3-4c52-9f7a-398046056a62
Feature: Submit and follow one deployment without an agent
  Background:
    Given a fresh checkout without Pi, a model or credentials

  @ac-1
  Scenario: Learn how to submit and recover without contacting the pipeline
    When I run "./factory --help" without setup
    Then help explains submission, status, settings, possible charges and exit codes
    When I run "./factory --help"
    Then help explains submission, status, settings, possible charges and exit codes
    And the pipeline has received no requests

  @ac-2 @ac-7 @ac-9
  Scenario: Submit once and recognize an earlier submission
    Given the pipeline has authorized the selected deployment
    When I run "./factory deploy"
    Then the simulation reports "accepted" for request test-17 on lab-west release F1
    And I am directed to follow progress without resubmitting or assuming verification
    And the pipeline received one submission
    When I run "./factory deploy"
    Then the simulation reports "accepted" for request test-17 on lab-west release F1
    And I see that nothing new started
    And exactly one installation was requested from the simulated provider

  @ac-3 @ac-9
  Scenario: Running the identical command does not grant authority
    Given the pipeline has not authorized the selected deployment
    When I run "./factory deploy"
    Then the simulation reports "refused" for request test-17 on lab-west release F1
    And I am directed to check authorization
    And the pipeline received only "deploy" and did not request any installation

  @ac-4 @ac-8 @ac-9
  Scenario: Recover the original request after the acceptance reply is lost
    Given the pipeline has authorized the selected deployment
    And the reply will be lost after acceptance
    When I run "./factory deploy"
    Then the outcome is uncertain and I am directed to check status for test-17
    When I run "./factory status" in a different fresh checkout
    Then the simulation reports "accepted" for request test-17 on lab-west release F1
    And I am directed to follow progress without resubmitting or assuming verification
    And the only pipeline calls were deploy followed by status
    And exactly one installation was requested from the simulated provider

  @ac-5 @ac-9
  Scenario Outline: Read the pipeline outcome without changing it
    Given the simulated pipeline recorded "<outcome>" with resource vm-test and unknown cost
    When I run "./factory status"
    Then the simulation reports "<outcome>" for request test-17 on lab-west release F1
    And I see vm-test, unknown cost and advice to "<action>"
    And the pipeline received only "status" and did not request any installation

    Examples:
      | outcome  | action                       |
      | running  | Follow progress              |
      | verified | Review the verification      |
      | failed   | Inspect the pipeline         |
      | refused  | Check operator authorization |
      | unknown  | Do not resubmit              |

  @ac-5
  Scenario Outline: Do not trust a reply that cannot establish the result
    Given the pipeline returns <fault>
    When I run "./factory status"
    Then the outcome is uncertain and I am directed to check status for test-17
    And the pipeline received only "status" and did not request any installation

    Examples:
      | fault                         |
      | an empty reply                |
      | an incomplete record          |
      | a different request ID        |
      | an unexpected submission      |
      | a raw service error           |

  @ac-5
  Scenario: Check the expected cost before the first submission
    Given the simulated pipeline estimates 28 USD per month for the pending request
    When I run "./factory status"
    Then the simulation reports "pending" for request test-17 on lab-west release F1
    And I see an estimate of 28 USD per month and no submission yet
    And the pipeline received only "status" and did not request any installation

  @ac-6
  Scenario: Distinguish a bad invocation from missing setup
    When I run "./factory deploy --target other"
    Then the invocation is invalid
    When I run "./factory deploy" without setup
    Then I see that pipeline setup is missing
    When I run "./factory status" without setup
    Then I see that pipeline setup is missing
    And the pipeline has received no requests
