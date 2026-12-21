@people
Feature: Users and groups
  The accounts are made by the build of the site; a scenario never creates or deletes one. A group made by a scenario
  is removed at its end.

  Scenario: The technician belongs to the service desk group
    Given I am logged in as the "administrator" user
    When I open the record of the group "Service Desk"
    Then the "Users" tab should list "Technician Tom"
    And the "Users" tab should not list "Requester Rita"
    When I open the record of the user "technician"
    Then the "Groups" tab should list "Service Desk"

  Scenario: A group is made, gets a member, and is removed
    Given I am logged in as the "administrator" user
    When I open the "New group" page
    And I put "Webship test group" in the "Name" field
    And I press "Add" in the form
    Then the page should show the record "Webship test group"
    When I open the "Users" tab of the record
    And I put "Requester Rita" in the "User" field
    And I press "Add" in the form
    Then the "Users" tab should list "Requester Rita"
    When I delete the group for good
    And I open the "Groups" page
    Then the list should not show the row "Webship test group"
