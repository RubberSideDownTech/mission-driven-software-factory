@story-3920fb54-e51d-4013-a55e-25d06eaed680 @synthetic-cloud
Feature: Connect the existing Roam controller for private browser access

  @ac-1
  Scenario Outline: Discover how to connect before installing tools
    When I ask "<command>" for offline help without Bun or a target
    Then I see the commands, settings, costs and limits without any provider calls
    And I see how to identify the VM and choose the tailnet during interactive sign-in

    Examples:
      | command |
      | doctor  |
      | connect |

  @ac-1
  Scenario: A tailnet is not a command argument
    When I run "./factory connect unapproved-network"
    Then exit 2 explains "Invalid invocation" without a write

  @ac-2
  Scenario: Keep the original controller identity without joining a network
    When I run "./factory deploy"
    Then I see matching infrastructure, costs unknown and access unverified
    And I see the exact numeric instance ID from creation without starting enrollment
    When I run "./factory status" from a fresh checkout
    Then I see matching infrastructure, costs unknown and access unverified
    And status does not offer a newly discovered ID as the original

  @ac-2
  Scenario Outline: Never substitute current inventory for an uncertain creation reply
    Given <problem>
    When I run "./factory deploy"
    Then the outcome is uncertain and I am told to check status, not resubmit
    And no original instance ID is offered
    When I run "./factory status" from a fresh checkout
    Then I see matching infrastructure, costs unknown and access unverified
    And status does not offer a newly discovered ID as the original
    And only one create was ever sent

    Examples:
      | problem                       |
      | a lost reply after creation    |
      | a missing creation ID          |
      | a malformed creation ID        |
      | an unquoted creation ID        |
      | an oversized creation ID       |

  @ac-2
  Scenario: A replacement VM has the same name but a different identity
    Given a replacement before post-create inspection
    When I run "./factory deploy"
    Then deployment blocks connection because the instance ID changed
    And only one create was ever sent
