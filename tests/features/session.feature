@session
Feature: Logging in and out, and what each profile gets
  The accounts are made by the build of the site; a scenario never creates one.

  Scenario: A technician logs in and out
    Given I am logged in as the "technician" user
    Then I should be logged in as "technician"
    And my profile should be "Technician"
    And I should be on the standard interface
    When I log out
    Then I should see the login form
    And I should not be logged in

  @js-off
  Scenario: A wrong password is refused
    When I log in with the login "technician" and the password "Not-the-password-1"
    Then the page should show the error "Incorrect username or password"
    And I should not be logged in

  @js-off
  Scenario: The default account of the installer is turned off
    When I log in with the login "tech" and the password "tech"
    Then the page should show the error "Incorrect username or password"

  Scenario: A requester gets the simplified interface
    Given I am logged in as the "requester" user
    Then I should be on the simplified interface
    And my profile should be "Self-Service"
    And the navigation should offer "FAQ"
    And the navigation should offer "Tickets"
    And the navigation should not offer "Administration"

  Scenario: The administrator gets the whole main menu
    Given I am logged in as the "administrator" user
    When I open the "Home" page
    Then the navigation should offer "Administration"
    And the navigation should offer "Assets"
    And my profile should be "Super-Admin"

  @js-off
  Scenario: A requester may not open the list of computers
    Given I am logged in as the "requester" user
    When I open the "Computers" page
    Then I should be refused access to the page

  @js-off
  Scenario: A visitor is asked to log in again
    When I open the "Tickets" page
    Then the page should show the error "Your session has expired"
    And I should not be logged in
