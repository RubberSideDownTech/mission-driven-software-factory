Feature: Reconstruct a decision comparison — d9f74fc9-4da9-4d31-9947-8d03470c6270

  @live
  Scenario: AC-2 AC-3 AC-4 — Create a new private comparison
    When I start the authorized live comparison
    Then the run creates its own six-trial archive with matching code, settings and model calls

  Scenario: AC-1 — Help is offline and side-effect free
    When I ask for comparison help in an empty home
    Then I see how to run, inspect and interpret results without creating an archive

  Scenario: AC-2 AC-3 AC-4 AC-5 — Inspect a saved live commissioning run
    Given the six planned decision trials in the private run
    When I use the report command without model access
    Then all arms start from the same document and evidence per case
    And the hybrid forwards only non-passes for an independent assessment
    And each revision follows the governing rejection and returns for fresh review
    And measured calls and usage match the journal separately from acceptance and correctness
    And each final artifact has a separate assessment tied to its exact text

  Scenario: AC-3 AC-5 — Stop when the author returns the original text
    Given the six planned decision trials in the private run
    When I replay a copy with an unchanged author response and repair budget remaining
    Then the hybrid forwards only non-passes for an independent assessment
    And each revision follows the governing rejection and returns for fresh review
    And the unchanged attempt is non-convergent without another review

  Scenario: AC-1 AC-5 — Distinguish invocation from operational failure
    When I request an invalid invocation and a missing archive
    Then the commands exit 2 and 1 respectively without creating a run

  Scenario: AC-3 AC-5 — Reconstruct simulated unfavorable and overridden results offline
    Given the six planned decision trials in the private run
    When I report a simulated clarification hold, exhausted repairs and an overturned rejection
    Then the report succeeds with no repair for the hold, three edits for exhaustion and acceptance without repair when Luna overturns Jev

  Scenario: AC-4 AC-5 — A worker disappears before a model returns
    Given the six planned decision trials in the private run
    When I report a copy ending at the first request
    Then one trial is interrupted with unknown usage and the other five never started
