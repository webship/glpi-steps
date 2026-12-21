@helpdesk
Feature: The simplified interface of a requester
  A requester reports an issue from the help desk home, a technician solves it, and the requester approves the
  solution. The ticket is removed at the end.

  Scenario: A requester reports an issue and approves its solution
    Given I am logged in as the "requester" user
    When I open the help desk form "Report an issue"
    And I enter in the form:
      | Title       | Webship test screen |
      | Description | My screen flickers. |
      | Category    | Hardware            |
    And I press "Submit" in the form
    Then the page should show the record "Webship test screen"
    And the ticket status should be "New"
    When I open the "Help desk home" page
    Then the "Ongoing tickets" tab should list "Webship test screen"
    Given I am logged in as the "technician" user
    When I open the record of the ticket "Webship test screen"
    And I add the private followup "The cable is loose."
    And I add the solution "I fixed the cable."
    Given I am logged in as the "requester" user
    When I open the record of the ticket "Webship test screen"
    Then the timeline should show the solution "I fixed the cable."
    And the timeline should not show the followup "The cable is loose."
    When I approve the solution
    Then the ticket status should be "Closed"
    Given I am logged in as the "administrator" user
    When I delete the record of the ticket "Webship test screen" for good

  Scenario: A requester finds an article in the help desk search and in the FAQ
    Given I am logged in as the "requester" user
    When I search the help desk for "password"
    Then the help desk search should offer "How to reset your password"
    When I open the "FAQ" page
    And I open the article "How to reset your password"
    Then the article should say "Forgotten password?"
