Feature: Correct a decision in one review cycle — 05852d32-c9f6-4890-8d30-668e22fdd491

  Scenario Outline: AC-1 through AC-5 — One judgment against a shared contract
    Given the "<draft>" decision case
    When the selected evaluator reviews it
    Then the result is <outcome> because of <reason>

    Examples:
      | draft      | outcome    | reason                                    |
      | conforming | PASSED     | no defect                                 |
      | single     | FAILED     | R5 missing trade-off                      |
      | multiple   | FAILED     | R3 forbidden status and R5 missing trade-off |
      | empty      | FAILED     | R2 missing required content               |
      | inline     | FAILED     | R3 forbidden status and R3 forbidden decider |
      | wrongTitle | FAILED     | R2 incorrect heading number               |
      | twoTerms   | FAILED     | R10 unlinked Restorer and R10 unlinked Ledger |
      | unrelated  | PASSED     | no defect                                 |
      | unaided    | FAILED     | R5 missing downside without extra facts   |
      | sameLine   | FAILED     | R10 link Restorer and R10 define SafePoint |
      | mixedTerms | FAILED     | R10 link Restorer and R10 define SafePoint |
      | repeated   | FAILED     | R3 forbidden status and R3 forbidden decider |
      | duplicate  | FAILED     | R12 repeating the approved recovery choice |
      | layout     | FAILED     | R7 moving a paragraph only                |
      | preference | PASSED     | no defect                                 |
      | missing    | Incomplete | missing references                        |
      | ambiguous  | Incomplete | unknown approval of an overlapping peer   |
      | corrected  | PASSED     | no defect                                 |

  @repair
  Scenario: AC-6 — One revision without changing the policy
    Given the "multiple" decision case
    When the selected evaluator reviews it
    Then the result is FAILED because of R3 forbidden status and R5 missing trade-off
    When a fresh doer applies that one judgment
    Then the status is removed and the storage cost explained without changing the policy
    And a fresh review passes against the same contract and evidence
