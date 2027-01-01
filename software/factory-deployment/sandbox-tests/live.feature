@story-34b1479c-749a-4c3a-85cd-d14bb7d7b65d @live-gcp
Feature: Read the real sandbox independently of deployment

  @ac-5 @running
  Scenario: Detect a wrong deletion deadline without changing the running VM
    Given Google reports the one running trial VM and its disk with the agreed automatic deletion
    When I check status with the agreed deadline
    Then status matches the infrastructure but does not claim Roam is ready
    When I check status expecting deletion one minute earlier
    Then status rejects the deletion deadline
    When I check status with the agreed deadline
    Then status matches the infrastructure but does not claim Roam is ready
    And Google still reports the same VM, disk and automatic deletion

  @ac-3 @guest
  Scenario: Check the actual Roam service before private enrollment
    Given the running trial has an authorized private inspection route
    When I inspect the enabled service on that same VM as the Roam account
    Then Roam 1.11.0 runs without root or workers and responds with HTTP 200 only on loopback
    And Google still reports the same VM, disk and automatic deletion

  @ac-6 @expired
  Scenario: Reconcile the empty project after the trial deadline
    Given the original deadline has passed and Google reports no VMs or disks
    When I check status with the agreed deadline
    Then status reports no surviving VM or disk and leaves billing unresolved
