@reuse-notebook-access-7359dc26-b78c-44ec-8734-ad5f19cbfbcd
Feature: Use existing factory file access without a second grant
  Background:
    Given an authorized local project with a notebook on main

  @ac-1 @ac-2
  Scenario: A fresh session in a linked worktree finds its own proposal without sharing it with main
    Given the scheduling amendment is committed only in a linked trial worktree
    When it asks "What did the scheduling amendment propose after commissioning?"
    Then the agent receives no matches on either source
    When a new session starts in the trial worktree without notebook configuration
    Then it sees a notebook search tool with a cue to search before asking a person
    When it asks "What did the scheduling amendment propose after commissioning?"
    Then the current revision alone supplies line 13 with two, the conditions for four and no authority to act
    And main reports no match

  @ac-1 @ac-3
  Scenario: A running session cannot use search after losing file access
    When it asks "Which Daytona version for Roam experiments?"
    Then it receives one dated platform passage distinguishing v2 and v0 with lines, section and path
    When the session loses its file read tool
    Then asking the same question is denied without revealing any notebook text or revision
