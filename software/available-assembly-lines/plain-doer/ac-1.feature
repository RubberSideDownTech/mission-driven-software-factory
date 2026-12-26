@offline @plain-doer-ac-1
Feature: Accept a task without a benchmark (plain-doer story ace5ea3d-da9d-4c18-bc75-e372868e8e75, AC-1)
  These examples exercise the launcher with a controlled Fabro command process and use real Fabro only for offline graph validation. They do not demonstrate a live doer.

  Scenario Outline: The task crosses the boundary without unrelated caller files
    Given a private greeting-task request with <starting state>
    When the caller prepares the selected plain-doer handoff offline
    Then the selected Fabro workflow validates offline and has one doer
    And its seed delivers the greeting requirements and names asset separately from source
    And the authored starting tree contains <source contents>
    And no unrelated caller files or attempt metadata cross the boundary
    And preparation does not report implementation success

    Examples:
      | starting state     | source contents    |
      | starting files     | the supplied files |
      | an empty tree      | nothing            |
      | null startingFiles | nothing            |

  Scenario: A missing declared asset directory produces a matched failure result
    Given a private greeting-task request with a missing asset directory
    When the caller prepares the selected plain-doer handoff offline
    Then preparation fails with a readable matching v1 result and no snapshot

  Scenario: An asset path linked to unrelated caller files does not cross the boundary
    Given a private greeting-task request whose asset directory links outside the attempt
    When the caller prepares the selected plain-doer handoff offline
    Then preparation rejects the linked directory with a matching failure result and no launch files

  Scenario: The caller can retain a reported failure without worker access
    Given a private greeting-task request with starting files
    When the caller records that worker launch was refused
    Then the attempt directory contains a matching v1 failure result that cannot be replaced

  Scenario Outline: Discover offline handoff tooling without starting work
    Given an empty plain-doer caller directory without operational inputs or credentials
    When the caller asks for <topic> help
    Then plain-doer helper help describes the action, its inputs and an example, and starts no work

    Examples:
      | topic          |
      | top-level      |
      | prepare        |
      | record-failure |

  Scenario: Preparing without the required attempt directory is invalid
    Given an empty plain-doer caller directory without operational inputs or credentials
    When the caller requests preparation without an attempt directory
    Then the helper identifies the missing argument and starts no work

  Scenario Outline: One invocation leaves a matched result without manual collection
    Given a private greeting-task request with starting files
    And a controlled Fabro command that <behavior>
    When the caller invokes the catalog launcher with only the attempt directory
    Then the launcher automatically leaves a matching <status> v1 result with retained evidence and <source outcome>
    And Fabro was called from private non-Git staging with only the selected one-doer workflow
    And the staged workflow and configuration declare no host hooks
    And the worker receives the greeting requirements and names asset separately from authored source, without unrelated caller files or attempt metadata
    And the launched workflow starts with the supplied files
    And the declared inputs remain unchanged

    Examples:
      | behavior                | status    | source outcome                   |
      | completes the workflow  | completed | a link to retrievable source     |
      | fails the workflow      | failed    | a reason no source was collected |
      | does not finish waiting | timed_out | a reason no source was collected |

  Scenario Outline: Provisioning failure is distinct from reaching the upload deadline
    Given a private greeting-task request with starting files
    And a controlled Fabro command that <behavior>
    When the caller invokes the catalog launcher with only the attempt directory
    Then the launcher automatically leaves a matching <status> v1 result with retained evidence and a reason no source was collected
    And the launcher checks run status while the first upload is unavailable
    And the declared inputs remain unchanged

    Examples:
      | behavior                       | status    |
      | fails before a sandbox exists  | failed    |
      | never makes a sandbox ready    | timed_out |

  Scenario Outline: Unreadable run status leaves a matched failure without exposing inspection output
    Given a private greeting-task request with starting files
    And a controlled Fabro command whose inspection returns malformed JSON <phase>
    When the caller invokes the catalog launcher with only the attempt directory
    Then the launcher automatically leaves a matching failed v1 result with retained evidence and a reason no source was collected
    And the launcher stops at the unusable inspection without exposing its raw output
    And the declared inputs remain unchanged

    Examples:
      | phase                    |
      | before uploading         |
      | after a successful wait  |

  Scenario: Source beyond the advertised collection limit does not become a completed snapshot
    Given a private greeting-task request with starting files
    And a controlled Fabro command whose worker produces source beyond the collection limit
    When the caller invokes the catalog launcher with only the attempt directory
    Then the launcher automatically leaves a matching failed v1 result with retained evidence and a reason no source was collected
    And Fabro was called from private non-Git staging with only the selected one-doer workflow
    And the seal reports that source exceeds the advertised limit
    And the declared inputs remain unchanged

  Scenario: A small source tree with a linked entry fails collection without a size diagnosis
    Given a private greeting-task request with starting files
    And a controlled Fabro command whose worker produces a linked source entry
    When the caller invokes the catalog launcher with only the attempt directory
    Then the launcher automatically leaves a matching failed v1 result with retained evidence and a reason no source was collected
    And Fabro was called from private non-Git staging with only the selected one-doer workflow
    And the seal rejects the linked source entry without reporting an oversized tree
    And the declared inputs remain unchanged

  Scenario: Distinct asset filenames survive transfer even when they decode to the same text
    Given a private greeting-task request with starting files
    And it supplies two distinct asset names that decode to the same UTF-8 text
    And a controlled Fabro command that completes the workflow
    When the caller invokes the catalog launcher with only the attempt directory
    Then the launcher automatically leaves a matching completed v1 result
    And Fabro was called from private non-Git staging with only the selected one-doer workflow
    And the worker receives the greeting requirements and names asset separately from authored source, without unrelated caller files or attempt metadata
    And the worker receives both asset names and their respective contents byte for byte
    And the declared inputs remain unchanged
    And both original asset names and contents remain unchanged

  Scenario: Distinct starting filenames survive collection even when they decode to the same text
    Given a private greeting-task request with starting files
    And it supplies two distinct starting filenames that decode to the same UTF-8 text
    And a controlled Fabro command that completes the workflow
    When the caller invokes the catalog launcher with only the attempt directory
    Then the launcher automatically leaves a matching completed v1 result with retained evidence and a link to retrievable source
    And Fabro was called from private non-Git staging with only the selected one-doer workflow
    And the worker receives the greeting requirements and names asset separately from authored source, without unrelated caller files or attempt metadata
    And the worker and returned snapshot preserve both starting filenames and contents byte for byte
    And the declared inputs remain unchanged

  Scenario: Caller archive defaults cannot omit a declared asset
    Given a private greeting-task request with starting files
    And a controlled Fabro command that completes the workflow
    And the caller has an archive default that excludes the names asset directory
    When the caller invokes the catalog launcher with only the attempt directory
    Then the launcher automatically leaves a matching completed v1 result
    And Fabro was called from private non-Git staging with only the selected one-doer workflow
    And the worker receives the greeting requirements and names asset separately from authored source, without unrelated caller files or attempt metadata
    And the launched workflow starts with the supplied files
    And the declared inputs remain unchanged
  Scenario Outline: Linked asset directories cannot expose unrelated files through the launcher
    Given a private greeting-task request whose <directory> links outside the attempt
    And a controlled Fabro command that completes the workflow
    When the caller invokes the catalog launcher with only the attempt directory
    Then the launcher automatically leaves a matching failed v1 result
    And the launcher made no Fabro calls
    And no worker workspace was created and the linked caller file is unchanged
    Examples:
      | directory              |
      | asset directory        |
      | nested asset directory |
  Scenario Outline: A large valid request still receives a matching result
    Given a private greeting-task request with starting files
    And its valid request JSON exceeds 64 KiB
    And a controlled Fabro command that <behavior>
    When the caller invokes the catalog launcher with only the attempt directory
    Then the launcher automatically leaves a matching <status> v1 result
    And Fabro was called from private non-Git staging with only the selected one-doer workflow
    And the worker receives the greeting requirements and names asset separately from authored source, without unrelated caller files or attempt metadata
    And the launched workflow starts with the supplied files
    And the declared inputs remain unchanged

    Examples:
      | behavior               | status    |
      | completes the workflow | completed |
      | fails the workflow     | failed    |

  Scenario Outline: The catalog launcher starts from scratch without starting files
    Given a private greeting-task request with <starting state>
    And a controlled Fabro command that completes the workflow
    When the caller invokes the catalog launcher with only the attempt directory
    Then the launcher automatically leaves a matching completed v1 result
    And Fabro was called from private non-Git staging with only the selected one-doer workflow
    And the worker receives the greeting requirements and names asset separately from authored source, without unrelated caller files or attempt metadata
    And the launched workflow starts with nothing in source
    And the declared inputs remain unchanged

    Examples:
      | starting state     |
      | an empty tree      |
      | null startingFiles |

  Scenario: A 16 MiB binary asset arrives at its supplied path without becoming source
    Given a private greeting-task request with starting files
    And it supplies a 16 MiB binary asset
    And a controlled Fabro command that completes the workflow
    When the caller invokes the catalog launcher with only the attempt directory
    Then the launcher automatically leaves a matching completed v1 result
    And Fabro was called from private non-Git staging with only the selected one-doer workflow
    And the worker receives the greeting requirements and names asset separately from authored source, without unrelated caller files or attempt metadata
    And the worker receives the binary asset byte for byte at its supplied asset path
    And the declared inputs remain unchanged

  Scenario: The worker waits for the caller to commit the uploaded task
    Given a private greeting-task request with starting files
    And a controlled Fabro command that completes the workflow
    And the controlled command retains the upload for an offline replay
    When the caller invokes the catalog launcher with only the attempt directory
    Then the launcher automatically leaves a matching completed v1 result
    And Fabro was called from private non-Git staging with only the selected one-doer workflow
    And the worker receives the greeting requirements and names asset separately from authored source, without unrelated caller files or attempt metadata
    And the worker seed waits without extracting until the complete upload is committed

  Scenario: The usual output directory can be the declared starting tree
    Given a private greeting-task request with starting files
    And the request declares the usual output directory as its starting tree
    And a controlled Fabro command that completes the workflow
    When the caller invokes the catalog launcher with only the attempt directory
    Then the launcher automatically leaves a matching completed v1 result
    And Fabro was called from private non-Git staging with only the selected one-doer workflow
    And the worker receives the greeting requirements and names asset separately from authored source, without unrelated caller files or attempt metadata
    And the launched workflow starts with the supplied files
    And the declared inputs remain unchanged

  Scenario: A corrupted upload cannot reach the doer
    Given a private greeting-task request with starting files
    And a controlled Fabro command that corrupts the uploaded task
    When the caller invokes the catalog launcher with only the attempt directory
    Then the launcher automatically leaves a matching failed v1 result
    And the worker starts no doer and extracts no task files

  Scenario: A caller file at the usual output location does not prevent a matching failure result
    Given a private greeting-task request with starting files
    And an unrelated caller file occupies the usual output path
    And a controlled Fabro command that fails the workflow
    When the caller invokes the catalog launcher with only the attempt directory
    Then the launcher automatically leaves a matching failed v1 result
    And the unrelated caller file is unchanged

  Scenario: A bad task input is reported without contacting Fabro
    Given a private greeting-task request with a missing asset directory
    And a controlled Fabro command that completes the workflow
    When the caller invokes the catalog launcher with only the attempt directory
    Then the launcher automatically leaves a matching failed v1 result
    And the launcher made no Fabro calls

  Scenario Outline: A missing input cannot be supplied by the launcher's output
    Given a private greeting-task request with starting files
    And the request names the missing <field> directory "<path>"
    And a controlled Fabro command that completes the workflow
    When the caller invokes the catalog launcher with only the attempt directory
    Then the launcher automatically leaves a matching failed v1 result
    And the usual output directory remains absent
    And the launcher made no Fabro calls

    Examples:
      | field         | path                        |
      | assets        | plain-doer-output/          |
      | startingFiles | plain-doer-output/          |
      | startingFiles | plain-doer-output/evidence/ |

  Scenario: Help needs no attempt or credentials
    Given an empty plain-doer caller directory without operational inputs or credentials
    And a controlled Fabro command that completes the workflow
    When the caller asks for launcher help by itself
    Then launcher help explains the invocation and result without changing caller files
    And the launcher made no Fabro calls

  Scenario: Appended help does not start a valid attempt
    Given a private greeting-task request with starting files
    And a controlled Fabro command that completes the workflow
    When the caller asks for launcher help after an attempt argument
    Then launcher help explains the invocation and result without changing caller files
    And the launcher made no Fabro calls

  Scenario: An invocation without an attempt argument does not start
    Given an empty plain-doer caller directory without operational inputs or credentials
    And a controlled Fabro command that completes the workflow
    When the caller invokes the catalog launcher without arguments
    Then the launcher identifies the missing attempt directory
    And the launcher made no Fabro calls

  @scb-limits-ac-5 @scb-limits-ac-7
  Scenario: A two-hour doer limit applies only to the selected invocation (SCB limits c9cb5a9b, AC-5 and AC-7)
    Given a private greeting-task request with starting files
    And a controlled Fabro command that completes the workflow
    When the caller chooses a two-hour doer limit and then launches a fresh independent attempt without settings
    Then the registered workflows and retained limits show two hours and then five minutes
    And each controller allows for the doer and final sealing

  @scb-limits-ac-5
  Scenario: A one-minute limit is not raised to the five-minute default (SCB limits c9cb5a9b, AC-5)
    Given a private greeting-task request with starting files
    And a controlled Fabro command that completes the workflow
    When the caller chooses a one-minute doer limit and a two-minute post-upload watchdog
    Then the registered workflow limits the doer to one minute and the evidence records both limits

  @scb-limits-ac-5
  Scenario Outline: Refuse an invalid execution limit before calling Fabro (SCB limits c9cb5a9b, AC-5)
    Given a private greeting-task request with starting files
    And a controlled Fabro command that completes the workflow
    When the caller chooses "<value>" as the doer execution seconds
    Then the launcher reports the invalid execution limit without calling Fabro

    Examples:
      | value |
      |       |
      | 0     |
      | 60s   |
      | 86401 |
