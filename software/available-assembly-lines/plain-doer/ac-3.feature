@offline @plain-doer-ac-3
Feature: Return evidence even if the doer stops (plain-doer story ace5ea3d-da9d-4c18-bc75-e372868e8e75, AC-3)
  The real launcher uses a controlled Fabro command process. The examples do not start a doer or contact a sandbox service.

  Scenario Outline: A stopped attempt retains its outcome and any safely collected final source
    Given a private greeting-task request with starting files
    And a controlled Fabro command that completes the workflow
    And the controlled attempt <behavior>
    When the caller invokes the catalog launcher with only the attempt directory
    And the controlled attempt's worker and command records are disposed of
    Then the caller can read a matching <status> result and retained execution evidence
    And the result reports that <source outcome>

    Examples:
      | behavior                                   | status    | source outcome                 |
      | reports failure after sealing source       | failed    | diagnostic source was retained |
      | interrupts the local wait after sealing source | failed | diagnostic source was retained |
      | interrupts the local wait after the seal fails | failed | the final seal failed         |
      | reports timeout after sealing source       | timed_out | diagnostic source was retained |
      | reports timeout after the seal fails        | timed_out | the final seal failed          |
      | fails the workflow                         | failed    | no final seal was confirmed    |
      | reports timeout before sealing source      | timed_out | no final seal was confirmed    |
      | does not finish waiting                    | timed_out | no terminal run was confirmed  |
      | does not finish waiting after sealing source | timed_out | diagnostic source was retained |
      | does not finish waiting after the seal fails | timed_out | the final seal failed         |
      | does not finish waiting and reports a different sealed run | timed_out | the inspected run did not match |
      | reports failure with invalid sealed source | failed    | the source artifact was rejected |
      | completes with invalid sealed source       | failed    | the source artifact was rejected |
