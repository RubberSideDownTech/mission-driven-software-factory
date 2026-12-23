Feature: Commission configurable decision studies — 4234a209-fec5-4fa2-9884-bee360de1b33

  @offline
  Scenario: AC-1 — Preview before spending
    When I preview the example and try an invalid run without credentials
    Then the plan succeeds, the invalid run exits 2 and neither creates an archive

  @offline
  Scenario: AC-4 AC-5 AC-6 — An independent analyst detects a false acceptance without live access
    Given a sealed synthetic run accepting a policy error
    When I prepare a blind packet and attempt a mismatched score submission
    Then the CLI refuses the submission and leaves the outcome unscored
    When I return a valid negative rating using the opaque ID
    Then offline verification reports an accepted but incorrect document and no private prose

  @offline
  Scenario Outline: Authorize document edits 60acbfaf-d628-4ac3-83f3-c0a1d9ecf871 AC-1 AC-3 — Observe a reviewer mistake
    Given a structurally valid but wrong <rule> rejection in the fixed comparison
    When the author applies it and the next reviewer accepts the changed decision
    Then the report retains the rejection, one revision, acceptance and an independent incorrect score
    And replay of the historical fixed policy preserves its original hold

    Examples:
      | rule |
      | R2   |
      | R7   |

  @offline
  Scenario: Authorize document edits 60acbfaf-d628-4ac3-83f3-c0a1d9ecf871 AC-2 AC-3 — No partial batch
    Given a rejection containing one valid and one stale edit with a repair still available
    Then the CLI reports the rejection, hold and incomplete outcome without any author request

  @structured
  Scenario: Authorize document edits 60acbfaf-d628-4ac3-83f3-c0a1d9ecf871 AC-1 AC-3 — Route one grounded batch and hold an invalid follow-up
    Given a scored two-defect run using structured feedback
    Then every author got one governing batch removing status and adding cost
    And a rejection targeting a nonexistent line ended incomplete without another author call

  @live @supplied
  Scenario: AC-2 — Change the contract and review a supplied draft
    When I run the CLI with a different specification and a supplied decision
    Then the selected reviewer gets the changed rule and exact text without a generation call

  @live @generated
  Scenario: AC-1 AC-2 AC-3 — Generate once and independently review in three ways
    Given the example's offline plan for one generated decision and three reviews
    When I execute the authorized experiment
    Then the archive accounts for one generation and all three planned workflows
    And every actual call uses the same contract and task facts for its revision

  Scenario: AC-1 AC-2 AC-3 — Reconstruct the saved experiment offline
    Given the example's offline plan for one generated decision and three reviews
    When I reopen the saved experiment
    Then the archive accounts for one generation and all three planned workflows
    And every actual call uses the same contract and task facts for its revision
    And replay rejects a substituted model and a changed provider response

  Scenario: AC-4 AC-5 AC-6 — Recover independent scores and analyze without a model
    Given the independently scored decision run
    When I export the run twice into new directories
    Then both exports are identical, exclude private text and reproduce the score counts
