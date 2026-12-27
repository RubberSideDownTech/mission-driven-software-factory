@live @fabro @lab-ac-2
Feature: Grade a program that uses a fixed temporary file
  stories/evaluate-one-scb-problem-with-fabro-a78ab8d1-935f-4157-8f1a-e9b2b096e3e4.md#ac-2

  Scenario: Independent commands can each create and read back the same absolute temporary filename
    Given a synthetic submission that leaves a file at a fixed path under /tmp
    When the offline Fabro grader evaluates it without a doer
    Then multiple commands independently create and read back the file without overwriting a previous command's file
    And the grader reports the program failures and confirms removal
