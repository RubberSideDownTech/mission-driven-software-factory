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
    When a new session starts without the plugin
    Then it no longer sees the search tool and the notebook is unchanged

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

  @ac-3 @ac-4 @ac-9
  Scenario: Identical answers do not borrow a heading from another revision
    Given main records a November cutoff and the trial repeats it under December too
    When it asks "December cutoff"
    Then only the trial's December occurrence is cited
    And main reports no match

  @ac-3 @ac-9
  Scenario: Reminders do not crowd the other revision's deadline out of the five excerpts
    Given the trial branch changes the December intake cutoff from 17:00 to 16:00 UTC
    And four trial reminders repeat the December intake cutoff question
    When it asks "What is the December intake cutoff for the trial?"
    Then the two cutoffs are visible with their own source revisions
    And both revisions report matches despite truncation

  @ac-2 @ac-3
  Scenario: A heading supplies the question and the next line supplies the answer
    Given a heading names the December intake cutoff above the time "17:00 UTC"
    When it asks "What is the December intake cutoff?"
    Then the cited answer under that heading is "17:00 UTC"
    When it asks "What time is the December intake cutoff?"
    Then the cited answer under that heading is "17:00 UTC"
    When the time under that heading changes to "18:00 UTC"
    And it asks "What time is the December intake cutoff?"
    Then the cited answer under that heading is "18:00 UTC"
    When it asks "What is the December intake cutoff?"
    Then the cited answer under that heading is "18:00 UTC"

  @ac-4
  Scenario: An omitted match still counts for its revision
    Given main has one brief mention of orchard tickets and the trial replaces it with five stronger matches on another page
    When it asks "orchard ticket reservations"
    Then all five displayed excerpts cite only the trial
    And both revisions report matches despite truncation

  @ac-3 @ac-9
  Scenario Outline: Compare revised deadlines even when other text appears on both branches
    Given the two December deadlines follow <context>
    When it asks "What is the December intake cutoff for the trial?"
    Then the two cutoffs are visible with their own source revisions
    And both revisions report matches despite truncation

    Examples:
      | context                      |
      | five shared reminders        |
      | differently worded reminders |
      | one renumbered reminder      |

  @ac-3 @ac-4 @ac-9
  Scenario: A fifth excerpt cannot erase a displayed passage's other source
    Given main and the trial record "Orchard ticket reservations open." under different headings on the same page
    And the trial adds four more orchard ticket reservation notices
    When it asks "orchard ticket reservations"
    Then both revisions report matches despite truncation
    And the opening notice appears once among five excerpts with its trial and main locations

  @ac-2 @ac-3 @ac-4 @ac-5
  Scenario: The trial commit is known but its notebook cannot be searched
    Given a trial branch commits an entry symlink to a file outside the notebook
    When it asks "Which Daytona did Roam choose?"
    Then the trial source is unavailable and no private text is returned
    And only main supplies the platform choice
