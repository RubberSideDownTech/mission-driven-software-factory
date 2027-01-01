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

  @ac-3
  Scenario: Check the original trial but do not mistake a match for guest verification
    Given an acknowledged matching creation
    When I run connect in a fresh checkout and privately enter "9988776655443322111"
    Then the original trial and IAP host match but login and private access remain unverified
    And only the expected read checks and one IAP handshake were attempted

  @ac-3
  Scenario Outline: Never trust a key learned only from the connection
    Given an acknowledged matching creation
    And <problem>
    When I run connect in a fresh checkout and privately enter "9988776655443322111"
    Then exit <code> explains "<reason>" without a write
    And no tunnel opened or host match was reported

    Examples:
      | problem                                | code | reason                 |
      | a missing SSH host key                 | 3    | host key               |
      | a duplicate SSH host key               | 3    | host key               |
      | a malformed SSH host key               | 3    | host key               |
      | a host key with extra lines            | 3    | host key               |
      | a key in the wrong namespace           | 3    | host key               |
      | a denied guest attributes read         | 1    | guest attributes       |
      | a replacement while reading attributes | 3    | ID not confirmed       |
      | a stopped VM after reading attributes  | 3    | ID not confirmed       |

  @ac-3
  Scenario Outline: Stop when the private SSH server cannot be confirmed
    Given an acknowledged matching creation
    And <problem>
    When I run connect in a fresh checkout and privately enter "9988776655443322111"
    Then exit <code> explains "<reason>" without a write
    And the single IAP attempt ended without reporting a host match

    Examples:
      | problem                            | code | reason               |
      | a different SSH server             | 3    | host key mismatch    |
      | a denied IAP connection            | 1    | IAP SSH handshake    |
      | a dropped SSH handshake            | 1    | IAP SSH handshake    |
      | a replacement during the handshake | 3    | ID not confirmed     |
      | a failed final identity read       | 1    | identity             |

  @ac-3
  Scenario: Bound a stalled handshake by the original deletion deadline
    Given an acknowledged matching creation
    And only four seconds remain
    And a stalled SSH handshake
    When I run connect in a fresh checkout and privately enter "9988776655443322111"
    Then exit 3 explains "Expired" without a write
    And the single IAP attempt ended without reporting a host match

  @ac-3
  Scenario: Do not accept an ID piped into a non-interactive session
    When I pipe the original ID to connect
    Then exit 3 explains "private terminal" without a write
    And connect has not contacted the provider

  @ac-3
  Scenario Outline: Require the recorded ID, not a guess from inventory
    When I run connect in a fresh checkout and privately enter "<input>"
    Then exit 3 explains "original instance ID" without a write
    And connect has not contacted the provider

    Examples:
      | input                |
      |                      |
      | 0                    |
      | 0123456789           |
      | 9988776655443322111x |
      | 18446744073709551616 |

  @ac-3
  Scenario: Reject the wrong ID even when it differs by just one
    Given an acknowledged matching creation
    When I run connect in a fresh checkout and privately enter "9988776655443322112"
    Then exit 3 explains "Original instance ID not confirmed" without a write
    And no matching trial or private access is reported

  @ac-3
  Scenario Outline: The original settings are not enough if the trial changed
    Given an acknowledged matching creation
    And <problem>
    When I run connect in a fresh checkout and privately enter "9988776655443322111"
    Then exit <code> explains "<reason>" without a write
    And no matching trial or private access is reported

    Examples:
      | problem                      | code | reason                    |
      | a replacement before connect | 3    | Original instance ID      |
      | a missing VM                 | 3    | Unexpected inventory      |
      | the VM has stopped           | 3    | not running               |
      | a changed startup script     | 3    | startup configuration     |
      | a later deletion deadline    | 3    | deletion deadline         |
      | a retained boot disk         | 3    | boot disk                 |
      | effective public SSH         | 3    | Effective firewall        |
      | partial inventory            | 1    | incomplete check          |
      | conflicting projects         | 3    | Active gcloud project     |

  @ac-3
  Scenario Outline: Reject an invalid trial window before asking for identity
    Given <problem>
    When I run "./factory connect"
    Then exit 3 explains "<reason>" without a write
    And connect has not contacted the provider

    Examples:
      | problem                       | reason   |
      | the trial has expired         | Expired  |
      | a deadline two hours away     | deadline |

  @ac-3
  Scenario: The private prompt cannot start
    Given a missing prompt helper
    When I start connect from a private terminal
    Then exit 1 explains "Cannot prompt" without a write
    And connect has not contacted the provider
