@offline @scb_analysis_ac2 @scb_analysis_ac7 @time_layers
Feature: Count implementation time once per indexed attempt
  AC-2 and AC-7 of stories/read-one-scb-trial-for-comparison-a317e417-5226-47ae-bd6e-f257804c82ac.md

  Background:
    Given a relocated "diagnostic grade" v1 trial with indexed attempt and measurement evidence
    And checkpoint two has one 11 ms implementation and checkpoint three never started

  @one_example
  Scenario: Equal durations belong to separate attempts and a measured zero is still known
    Given checkpoint one records 0, 7 and 7 ms on three different implementation attempts
    When the analyst runs "scb analyze --run ./trial --output ./analysis"
    Then checkpoint one lists all three times in order and totals 14 ms, giving 25 ms for the run

  @duration_grid
  Scenario Outline: One unknown duration hides the sum, not the other attempts
    Given checkpoint one has <count> distinct implementation attempts
    When I analyze every combination of 0 ms, 7 ms and unknown time for those attempts
    Then each report pairs the times with their indexed attempts in order
    And when all times are known checkpoint one shows their sum and the run adds 11 ms
    And with any unknown time both sums are unknown but checkpoint two still shows 11 ms

    Examples:
      | count |
      | 1     |
      | 2     |
      | 3     |

  @time_pairs
  Scenario: Index order determines display order, not which attempt owns a duration
    Given checkpoint one lists attempt A at 991 ms before attempt B at 7 ms
    When I analyze before and after reversing just their order in the index
    Then the attempt rows reverse with their times and neither time total changes

  @time_pairs
  Scenario: Controller elapsed time is independent of implementation time
    Given checkpoint one lists attempt A at 991 ms before attempt B at 7 ms
    When I analyze before and after increasing only controller time from 4000 to 5000 ms
    Then controller time increases by 1000 ms but implementation times are unchanged

  @time_pairs
  Scenario: Extra time counts in full even across one second
    Given checkpoint one lists attempt A at 991 ms before attempt B at 7 ms
    When I analyze before and after increasing just attempt A by 20 ms
    Then attempt A, checkpoint one and the run each gain 20 ms and other attempt times stay fixed

  @damaged_time
  Scenario Outline: An unusable duration does not erase input tokens or the next attempt
    Given attempt A has <record> and attempt B took 7 ms at checkpoint one
    And those attempts recorded 2 and 3 input tokens respectively
    When the analyst runs "scb analyze --run ./trial --output ./analysis"
    Then A shows <first> and B shows 7 ms with 5 input tokens in total
    And checkpoint one shows <checkpoint> and the run shows <run> for implementation time

    Examples:
      | record               | first   | checkpoint | run     |
      | no duration field    | unknown | unknown    | unknown |
      | a negative duration  | unknown | unknown    | unknown |
      | the text "5"         | unknown | unknown    | unknown |
      | a duration of 5 ms   | 5 ms    | 12 ms      | 23 ms   |

  @zero_run
  Scenario: A run with measured zeros has a known total even with a checkpoint never started
    Given checkpoint one has one measured 0 ms attempt and checkpoint two now records 0 ms
    When the analyst runs "scb analyze --run ./trial --output ./analysis"
    Then each started checkpoint and the run show 0 ms of implementation time
