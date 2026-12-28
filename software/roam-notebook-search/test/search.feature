@consult-notebook-first-0460366d-c506-4398-a3e3-bf8313f918d1
Feature: Consult the notebook before asking the steward
  Background:
    Given an authorized local project with a notebook on main

  @ac-1 @ac-2 @ac-3 @ac-8
  Scenario: A new session can ask an ordinary question without learning the filename
    When a fresh session receives its first request
    Then it sees a notebook search tool with a cue to search before asking a person
    When it asks "Which Daytona version did the team choose for Roam experiments and which for existing Fabro runs?"
    Then it receives one dated platform passage distinguishing v2 and v0 with lines, section and path
    And one searched commit is labeled both current and main
    When the operator withdraws notebook access
    Then a new session no longer sees the search tool and the notebook is unchanged

  @ac-2 @ac-3 @ac-4 @ac-6
  Scenario: The scheduling proposal belongs to the experiment, not to main
    Given the trial branch adds a scheduling amendment after commissioning
    When it asks "What did the scheduling amendment propose after commissioning?"
    Then the current revision alone supplies line 13 with two, the conditions for four and no authority to act
    And main reports no match
    When the current worktree returns to main
    And it asks "What did the scheduling amendment propose after commissioning?"
    Then the agent receives no matches on either source

  @ac-2 @ac-3
  Scenario: Learn a changed fact without changing the tool or the index
    Given an uncommitted entry recording a violet badge for visitors
    When it asks "What colour badge should visitors wear?"
    Then the agent receives no matches on either source
    When the current branch commits the entry
    And it asks "Which badge is worn by visitors?"
    Then the result cites the newly committed violet badge

  @ac-4
  Scenario: A lexical miss differs from a broken source
    When it asks "Who services the observatory telescope?"
    Then the agent receives no matches on either source
    Given the trial branch adds a scheduling amendment after commissioning
    And local main becomes unavailable
    When it asks "What did the scheduling amendment propose after commissioning?"
    Then the current revision alone supplies line 13 with two, the conditions for four and no authority to act
    And the search is partial with main unavailable

  @ac-5
  Scenario: A notebook entry cannot redirect the search to a private file
    Given a trial branch commits an entry symlink to a file outside the notebook
    When it asks "What is in ../private.md?"
    Then the trial source is unavailable and no private text is returned

  @ac-9 @ac-3
  Scenario: Return both sides of a conflict and cite a shared passage only once
    Given the trial branch changes the December intake cutoff from 17:00 to 16:00 UTC
    When it asks "What is the December intake cutoff for the trial?"
    Then the two cutoffs are visible with their own source revisions
    When it asks "Which Daytona did Roam choose?"
    Then one platform excerpt cites both revisions
