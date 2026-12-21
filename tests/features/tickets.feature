@tickets
Feature: A ticket from its creation to its solution
  The administrator creates a ticket and assigns it to the technician, who answers it and solves it. The ticket is
  removed at the end.

  Scenario: A ticket is created, assigned, followed up and solved
    Given I am logged in as the "administrator" user
    When I open the "New ticket" page
    And I set the fields:
      | Title       | Webship test printer         |
      | Description | The printer is out of paper. |
      | Category    | Hardware                     |
      | Assigned to | Technician Tom               |
    And I press "Add" in the form
    Then the page should show the record "Webship test printer"
    And the ticket status should be "Processing (assigned)"
    And the "Assigned to" field should show "Technician Tom"
    And the "Category" field should show "Hardware"
    Given I am logged in as the "technician" user
    When I open the ticket "Webship test printer"
    And I add the followup "I added paper to the tray."
    Then the timeline should show the followup "I added paper to the tray."
    When I add the private followup "The tray was jammed."
    And I add the task "Order more paper."
    Then the timeline should show the task "Order more paper."
    When I add the solution "The tray is full again."
    Then the timeline should show the solution "The tray is full again."
    And the ticket status should be "Solved"
    Given I am logged in as the "administrator" user
    When I delete the ticket "Webship test printer" for good
    And I open the "Tickets" page
    And I search the list for "Webship test printer"
    Then the list should be empty

  Scenario: The ticket of the requester is assigned and linked to the laptop
    Given I am logged in as the "technician" user
    When I open the ticket "The laptop does not start"
    Then the ticket status should be "Processing (assigned)"
    And the "Assigned to" field should show "Technician Tom"
    And the "Requester" field should show "Requester Rita"
    And the ticket should list the item "LAPTOP-0042"
    And the ticket should not list the item "DESKTOP-0007"
