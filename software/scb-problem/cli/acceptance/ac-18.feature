@offline
Feature: Implement exactly one checkpoint (laboratory AC-18)
  stories/evaluate-one-scb-problem-with-fabro-a78ab8d1-935f-4157-8f1a-e9b2b096e3e4.md#ac-18
  These scenarios exercise offline launchers, not agents or graders.

  Scenario: Select plain-doer from the shipped catalog for supplied checkpoint 2 source
    Given the pinned problem and the shipped plain-doer entry with an offline launcher
    When I implement checkpoint 2 from "./cp1/source" into "./cp2"
    Then the line received one private v1 request with the current statement, all declared assets and the supplied source
    And the completed implementation and attempt evidence are usable after relocation
    And implementation neither grades nor advances checkpoints

  Scenario Outline: Prepare only the current task and retain the complete implementation, including in-tree aliases
    Given the pinned problem and an offline compatible line configured to "<outcome>"
    When I implement checkpoint <checkpoint> from "<source>" into "<output>"
    Then the line received one private v1 request with the current statement, all declared assets and the supplied source
    And the completed implementation and attempt evidence are usable after relocation
    And implementation neither grades nor advances checkpoints

    Examples:
      | outcome   | checkpoint | source       | output |
      | completed | 1          | ./empty      | ./cp1  |
      | completed | 2          | ./cp1/source | ./cp2  |
      | safe-links | 2         | ./cp1/source | ./cp2  |

  Scenario Outline: A reported line stop retains evidence but does not publish an implementation
    Given the pinned problem and an offline compatible line configured to "<outcome>"
    When I implement checkpoint 1 from "./empty" into "./cp1"
    Then the laboratory retains the reported "<outcome>" and any recovered snapshot as evidence only
    And implementation neither grades nor advances checkpoints

    Examples:
      | outcome   |
      | failed    |
      | timed_out |

  Scenario Outline: A completed launcher report is not enough when its evidence is unusable
    Given the pinned problem and an offline compatible line configured to "<case>"
    When I implement checkpoint 1 from "./empty" into "./cp1"
    Then implementation stops without publishing source and retains the launcher report and safe partial evidence
    And implementation neither grades nor advances checkpoints

    Examples:
      | case                 |
      | missing-evidence     |
      | malformed-evidence   |
      | missing-input        |
      | wrong-input          |
      | missing-native       |
      | wrong-evidence-id    |
      | wrong-outcome        |
      | wrong-snapshot       |
      | omit-outcome         |
      | omit-snapshot        |
      | omit-configuration   |
      | omit-nativeEvidence  |
      | omit-elapsedMs       |
      | omit-requested       |
      | omit-observed        |
      | omit-billingBasis    |
      | omit-chargeUsd       |
      | omit-tokens          |
      | incomplete-model     |
      | incomplete-tokens    |

  Scenario Outline: An unsafe snapshot link does not erase a reported line timeout
    Given the pinned problem and an offline compatible line configured to "unsafe-timeout-<link>"
    When I implement checkpoint 1 from "./empty" into "./cp1"
    Then the laboratory records both the reported timeout and the snapshot rejection without publishing source
    And implementation neither grades nor advances checkpoints

    Examples:
      | link     |
      | absolute |
      | escaping |
      | cyclic   |
      | dangling                |
      | special                 |
      | cycle-through-directory |
      | escape-through-alias    |

  Scenario: An escaping link in supplied source is rejected before launch
    Given the pinned problem and an offline compatible line configured to "completed"
    When I request implementation with a supplied link outside the source tree
    Then implementation rejects the supplied link without launching or writing results

  Scenario Outline: A controller stop does not invent a line outcome or accept an unverified snapshot
    Given the pinned problem and an offline compatible line configured to "<case>"
    When I implement checkpoint 1 from "./empty" into "./cp1"
    Then the laboratory reports "<reason>" with partial evidence and no observed line outcome
    And implementation neither grades nor advances checkpoints

    Examples:
      | case       | reason               |
      | missing    | Missing result.json  |
      | malformed  | Malformed result     |
      | mismatched | Attempt ID mismatch  |
      | deadline           | Controller deadline  |
      | deadline-malformed | Controller deadline  |

  Scenario Outline: A line report cannot override the controller deadline
    Given the pinned problem and an offline compatible line configured to "deadline-<outcome>"
    When I implement checkpoint 1 from "./empty" into "./cp1"
    Then the laboratory retains the reported "<outcome>" separately from the controller deadline and publishes no source
    And implementation neither grades nor advances checkpoints

    Examples:
      | outcome   |
      | timed_out |
      | completed |

  Scenario Outline: A launcher process failure does not erase a matching line report
    Given the pinned problem and an offline compatible line configured to "<case>"
    When I implement checkpoint 1 from "./empty" into "./cp1"
    Then the laboratory retains the reported "<outcome>" separately from "<failure>" and publishes no source
    And implementation neither grades nor advances checkpoints

    Examples:
      | case              | outcome   | failure                 |
      | signal-timed_out  | timed_out | Launcher stopped by SIGKILL |
      | signal-failed     | failed    | Launcher stopped by SIGKILL |
      | signal-completed  | completed | Launcher stopped by SIGKILL |
      | nonzero-completed | completed | Launcher exit 7 contradicts its completed result |

  Scenario: Inaccessible unrelated scratch does not erase a timeout's readable evidence
    Given the pinned problem and an offline compatible line configured to "unreadable-timeout"
    When I implement checkpoint 1 from "./empty" into "./cp1"
    Then the laboratory retains the reported "timed_out" and any recovered snapshot as evidence only
    And the inaccessible scratch entries are recorded as omissions without losing readable diagnostics
    And implementation neither grades nor advances checkpoints
