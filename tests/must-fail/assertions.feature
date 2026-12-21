@must-fail
Feature: Assertions that must fail
  Each scenario asserts what the test site is not, at its last step. tests/check-must-fail.js runs them and checks that
  each one fails with the message of its description, a hint and the page, so that a step that would pass anywhere
  is caught. They only read the site.

  Scenario: An account is not another
    Fails with: Expected "administrator" (Admin Ada) to be logged in.
    Given I am logged in as the "technician" user
    Then I should be logged in as "administrator"

  Scenario: A logged-in account is not a visitor
    Fails with: Expected nobody to be logged in.
    Given I am logged in as the "technician" user
    Then I should not be logged in

  Scenario: A visitor is not logged in
    Fails with: Expected somebody to be logged in, found a visitor
    When I open the "Home" page
    Then I should be logged in

  Scenario: An account that is not in the registry
    Fails with: There is no account "editor" in worldParameters.users.
    Given I am logged in as the "editor" user

  @js-off
  Scenario: A wrong password is not refused with another error
    Fails with: Expected the error "Your account is locked".
    When I log in with the login "technician" and the password "Not-the-password-1"
    Then the page should show the error "Your account is locked"

  Scenario: A logged-in page is no error page
    Fails with: Expected the error "Incorrect", and somebody is logged in.
    Given I am logged in as the "technician" user
    Then the page should show the error "Incorrect"

  Scenario: The technician has no other profile
    Fails with: Expected the profile "Super-Admin".
    Given I am logged in as the "technician" user
    Then my profile should be "Super-Admin"

  Scenario: A requester gets no standard interface
    Fails with: Expected the standard interface.
    Given I am logged in as the "requester" user
    Then I should be on the standard interface

  Scenario: A page the profile may open is not refused
    Fails with: Expected the site to refuse the page.
    Given I am logged in as the "technician" user
    When I open the "Computers" page
    Then I should be refused access to the page

  @js-off
  Scenario: A page the profile may not open is refused
    Fails with: The site refused the page.
    Given I am logged in as the "requester" user
    When I open the "Computers" page
    Then I should not be refused access to the page

  Scenario: A requester has no administration in the menu
    Fails with: The main menu does not offer "Administration".
    Given I am logged in as the "requester" user
    Then the navigation should offer "Administration"

  Scenario: The administrator has administration in the menu
    Fails with: The main menu offers "Administration".
    Given I am logged in as the "administrator" user
    When I open the "Home" page
    Then the navigation should not offer "Administration"

  Scenario: A page that does not exist
    Fails with: There is no page "Invoices" to open.
    Given I am logged in as the "technician" user
    When I open the "Invoices" page

  Scenario: A field the form does not have
    Fails with: There is no field "Colour" on the form.
    Given I am logged in as the "technician" user
    When I open the "New ticket" page
    And I put "Blue" in the "Colour" field

  Scenario: An option the list does not offer
    Fails with: "Category" offered no option "Furniture".
    Given I am logged in as the "technician" user
    When I open the "New ticket" page
    And I put "Furniture" in the "Category" field

  Scenario: A field does not show another value
    Fails with: The "Category" field does not show "Software".
    Given I am logged in as the "technician" user
    When I open the record of the ticket "The laptop does not start"
    Then the "Category" field should read "Software"

  Scenario: A button the form does not have
    Fails with: The form has no button "Publish".
    Given I am logged in as the "technician" user
    When I open the "New ticket" page
    And I press "Publish" in the form

  Scenario: No message without an action
    Fails with: The site showed no message "Item successfully added".
    Given I am logged in as the "technician" user
    When I open the "Computers" page
    Then the page should show the message "Item successfully added"

  Scenario: A record page shows its own record
    Fails with: The page does not show the record "DESKTOP-0007".
    Given I am logged in as the "technician" user
    When I open the record of the computer "LAPTOP-0042"
    Then the page should show the record "DESKTOP-0007"

  Scenario: A tab the record does not have
    Fails with: The page has no tab "Invoices".
    Given I am logged in as the "technician" user
    When I open the record of the computer "LAPTOP-0042"
    And I open the "Invoices" tab of the record

  Scenario: An open ticket is not solved
    Fails with: The ticket status is not "Solved".
    Given I am logged in as the "technician" user
    When I open the record of the ticket "The laptop does not start"
    Then the ticket status should be "Solved"

  Scenario: A follow-up nobody wrote
    Fails with: The timeline shows no followup "Nobody wrote this."
    Given I am logged in as the "technician" user
    When I open the record of the ticket "The laptop does not start"
    Then the timeline should show the followup "Nobody wrote this."

  Scenario: A computer the ticket does not list
    Fails with: The ticket does not list the item "DESKTOP-0007".
    Given I am logged in as the "technician" user
    When I open the record of the ticket "The laptop does not start"
    Then the ticket should list the item "DESKTOP-0007"

  Scenario: A computer that does not exist cannot be linked
    Fails with: "Computer" offered no option "NOPE-0000".
    Given I am logged in as the "technician" user
    When I open the record of the ticket "The laptop does not start"
    And I link the computer "NOPE-0000" to the ticket

  Scenario: An open ticket asks for no approval
    Fails with: The ticket asks for no approval of its solution.
    Given I am logged in as the "requester" user
    When I open the record of the ticket "The laptop does not start"
    And I approve the solution

  Scenario: A list does not hold a row it does not show
    Fails with: The list shows no row "Nobody Here".
    Given I am logged in as the "technician" user
    When I open the "Computers" page
    Then the list should show the row "Nobody Here"

  Scenario: A list shows the rows it holds
    Fails with: The list does not show 5 rows.
    Given I am logged in as the "technician" user
    When I open the "Computers" page
    Then the list should show 5 rows

  Scenario: A row with cells the list does not have
    Fails with: The list shows no row with NAME "LAPTOP-0042", TYPE "Desktop".
    Given I am logged in as the "technician" user
    When I open the "Computers" page
    Then the list should show a row with:
      | Name | LAPTOP-0042 |
      | Type | Desktop     |

  Scenario: A record that does not exist cannot be opened
    Fails with: The list shows no row "NOPE-0000".
    Given I am logged in as the "technician" user
    When I open the record of the computer "NOPE-0000"

  Scenario: A tab does not list what it does not hold
    Fails with: The "Users" tab does not list "Requester Rita".
    Given I am logged in as the "administrator" user
    When I open the record of the group "Service Desk"
    Then the "Users" tab should list "Requester Rita"

  Scenario: An article that does not exist
    Fails with: The articles list does not offer "Nonexistent article".
    Given I am logged in as the "technician" user
    When I open the "Knowledge base" page
    Then the articles list should offer "Nonexistent article"

  Scenario: An article that does not exist cannot be opened
    Fails with: The articles list offers no "Nonexistent article".
    Given I am logged in as the "technician" user
    When I open the "Knowledge base" page
    And I open the article "Nonexistent article"

  Scenario: An article does not say what it does not hold
    Fails with: The article does not say "Call the vendor".
    Given I am logged in as the "technician" user
    When I open the "Knowledge base" page
    And I open the article "How to reset your password"
    Then the article should say "Call the vendor"

  Scenario: The help desk search does not offer what it does not hold
    Fails with: The help desk search does not offer "Nonexistent article".
    Given I am logged in as the "requester" user
    When I search the help desk for "password"
    Then the help desk search should offer "Nonexistent article"

  Scenario: A form the help desk does not have
    Fails with: The help desk home offers no form "Order a pizza".
    Given I am logged in as the "requester" user
    When I open the help desk form "Order a pizza"

  Scenario: A logged-in page shows no login form
    Fails with: Expected the login form.
    Given I am logged in as the "technician" user
    Then I should see the login form
