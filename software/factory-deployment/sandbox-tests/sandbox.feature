@story-34b1479c-749a-4c3a-85cd-d14bb7d7b65d @synthetic-cloud
Feature: Direct Roam sandbox infrastructure

  @ac-1
  Scenario: Discover the trial before setup
    When I ask for help without Bun or a target
    Then I see the commands, settings, costs and limits without any provider calls

  @ac-1
  Scenario: Discover the safety requirements from doctor before installing tools
    When I ask doctor for help without Bun or a target
    Then I see the commands, settings, costs and limits without any provider calls
    And I can find the operator safeguards and private access guidance in the CLI

  @ac-2 @ac-4
  Scenario Outline: Correct the first invalid setting before contacting Google
    Given <problem>
    When I run "./factory doctor"
    Then exit 3 explains "<setting>" without a write
    And I see "<action>" and the offline help command without any provider calls

    Examples:
      | problem                       | setting         | action                     |
      | only legacy pipeline settings | FACTORY_PROJECT | Project ID                 |
      | an invalid zone               | FACTORY_ZONE    | Compute Engine             |
      | a default network             | FACTORY_NETWORK | VPC networks               |
      | a malformed deadline          | FACTORY_EXPIRES | YYYY-MM-DDTHH:MM:SSZ       |

  @ac-2 @ac-4
  Scenario: Check the empty sandbox first
    When I run "./factory doctor"
    Then the check passes without changing anything
    And I see the private access checks left to the operator

  @ac-2 @ac-4
  Scenario Outline: Preflight blocks unsafe deployment
    Given <problem>
    When I run "./factory doctor"
    Then exit <exit> explains "<reason>" without a write
    When I run "./factory deploy"
    Then exit <exit> explains "<reason>" without a write

    Examples:
      | problem                      | exit | reason                |
      | only legacy pipeline settings | 3   | FACTORY_PROJECT       |
      | conflicting projects          | 3   | Active gcloud project |
      | a deadline two hours away     | 3   | deadline              |
      | an unavailable zone           | 3   | Zone                  |
      | a different network           | 3   | subnet                |
      | a missing subnet              | 1   | subnet private-lab    |
      | no explicit ingress denial    | 3   | ingress               |
      | public SSH                    | 3   | ingress               |
      | an inherited public allow     | 3   | ingress               |
      | unreadable network policies   | 1   | effective firewall    |
      | an unrelated disk             | 3   | inventory             |
      | partial inventory             | 1   | incomplete            |
      | no active account             | 1   | no active gcloud      |
      | access denied                 | 1   | incomplete            |

  @ac-4
  Scenario: Invalid arguments cannot change the target
    When I run "./factory deploy another-project"
    Then exit 2 explains "Invalid invocation" without a write

  @ac-3 @ac-4 @ac-5
  Scenario: Create once, verify the resources and never claim private access
    When I run "./factory deploy"
    Then the one create requests a bounded VM and a loopback Roam installation
    And I see matching infrastructure, costs unknown and access unverified
    When I run "./factory deploy"
    Then exit 3 explains "Existing trial" without a write
    When I run "./factory status" from a fresh checkout
    Then I see matching infrastructure, costs unknown and access unverified
    And only one create was ever sent

  @ac-3 @ac-5
  Scenario: Acknowledgment with a warning still requires checking the resources
    Given a successful create with warnings
    When I run "./factory deploy"
    Then I see matching infrastructure, costs unknown and access unverified
    And only one create was ever sent

  @ac-7 @ac-5
  Scenario: Recover the same machine after a lost response
    Given a lost reply after creation
    When I run "./factory deploy"
    Then the outcome is uncertain and I am told to check status, not resubmit
    When I run "./factory status" from a fresh checkout
    Then I see matching infrastructure, costs unknown and access unverified
    And only one create was ever sent

  @ac-5
  Scenario Outline: Status rejects drift independently of the previous successful deploy
    Given an acknowledged matching creation
    And <change>
    When I run "./factory status" from a fresh checkout
    Then exit <exit> explains "<reason>" without a write

    Examples:
      | change                        | exit | reason                |
      | the VM has stopped            | 3    | not running           |
      | a different zone              | 3    | target                |
      | a missing trial label         | 3    | target                |
      | an attached identity          | 3    | cloud identity        |
      | a GPU                         | 3    | machine               |
      | a larger machine              | 3    | machine               |
      | a different VM network        | 3    | network               |
      | a different VM subnet         | 3    | network               |
      | an oversized disk             | 3    | boot disk             |
      | a retained boot disk          | 3    | auto-delete           |
      | a later deletion deadline     | 3    | deletion deadline     |
      | stop instead of delete        | 3    | deletion deadline     |
      | a changed startup script      | 3    | startup configuration |
      | a disabled guest attribute setting | 3 | startup configuration |
      | another network interface     | 3    | network               |
      | omitted effective rules       | 1    | incomplete            |
      | effective public SSH          | 3    | firewall              |
      | a missing VM                  | 3    | inventory             |
      | an incomplete response        | 1    | incomplete            |
      | denied inspection             | 1    | incomplete            |

  @ac-6
  Scenario Outline: Recheck inventory after expiry
    Given the trial has expired
    And <inventory>
    When I run "./factory status"
    Then exit <exit> explains "<reason>" without a write
    And the observed inventory is "<result>"

    Examples:
      | inventory             | exit | reason            | result           |
      | empty inventory       | 3    | final billing     | VMs: 0, disks: 0 |
      | an unrelated disk     | 3    | resources remain  | VMs: 0, disks: 1 |
      | a surviving VM        | 3    | resources remain  | VMs: 1, disks: 0 |
      | denied inspection     | 1    | incomplete        | UNKNOWN          |
