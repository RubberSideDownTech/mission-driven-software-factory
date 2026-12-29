@account-for-learning-be2058df-cd02-4be0-8723-df77dc4d2668 @ac-1
Feature: The agent sees the research handoff question without a steward reminder

  Scenario Outline: The question is present before either response
    Given a factory research session in the <folder> with project skills enabled
    When the team reports "The faster intake step didn't change overall turnaround."
    Then the agent sees the decision, record and deferral question before responding
    When the team asks "Summarize where we ended up."
    Then the agent sees the decision, record and deferral question before responding

    Examples:
      | folder            |
      | worktree root     |
      | project subfolder |
