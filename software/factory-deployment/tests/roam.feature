@story-856e3b2b-4d35-4bd9-a4d2-fa40364e5078
Feature: Try a Roam release before upgrading a running factory

  @ac-1 @ac-2 @ac-3 @ac-4
  Scenario: A real release change preserves private work
    Given a fresh installation of the starting release
    Then the owner signs in, no missions, sessions or workers exist and a visitor is denied
    When the owner saves a conversation and changes a setting
    And the same release restarts with its saved data
    Then the same owner can read the message and setting but a visitor is denied
    When I restore a separate copy of the stopped installation on the old release
    Then the same owner, message, setting and visitor denial are verified before upgrading
    When the newer release starts on the original installation
    Then the same owner can read the message and setting but a visitor is denied
    And the running release has changed to the selected version

  @ac-2 @ac-3
  Scenario: A fresh store cannot be mistaken for retained work
    Given a fresh installation of the starting release
    When the owner saves a conversation and changes a setting
    And only a blank store is available for recovery
    Then the persistence check rejects the restored installation and blocks the upgrade
