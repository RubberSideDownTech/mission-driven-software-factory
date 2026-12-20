@offline @plain-doer-ac-2
Feature: Retrieve the resulting implementation (plain-doer story ace5ea3d-da9d-4c18-bc75-e372868e8e75, AC-2)
  A controlled Fabro process supplies the authored greeting program. The launcher collects it through the staged workflow's source artifact, without running a live doer.

  Scenario Outline: The completed greeting implementation remains usable after worker disposal
    Given a private greeting-task request with <starting state>
    And a controlled Fabro command that completes the workflow
    And the controlled worker leaves a greeting program in its authored source
    When the caller invokes the catalog launcher with only the attempt directory
    Then Fabro was called from private non-Git staging with only the selected one-doer workflow
    And the staged workflow and configuration declare no host hooks
    And the worker receives the greeting requirements and names asset separately from authored source, without unrelated caller files or attempt metadata
    And before the greeting program is authored, the worker source contains <initial source>
    And the declared inputs remain unchanged
    When the simulated worker is disposed of
    Then the matching completed result points to retained evidence and <retained source>, without the supplied asset
    And the retrieved program prints one greeting per supplied name

    Examples:
      | starting state | initial source    | retained source                                   |
      | starting files | the supplied files | a greeting program and unchanged supporting files |
      | an empty tree  | nothing            | a greeting program only                            |
