@assets
Feature: Computers and the tickets about them
  A technician adds a computer, links it to a ticket, and finds the ticket on the computer. Both are removed at the
  end.

  Scenario: A computer is added and linked to a ticket
    Given I am logged in as the "technician" user
    When I open the "New computer" page
    And I enter in the form:
      | Name          | Webship test PC |
      | Serial number | WT-0001         |
      | Type          | Desktop         |
      | Location      | Head office     |
    And I press "Add" in the form
    Then the page should show the record "Webship test PC"
    And the "Type" field should read "Desktop"
    And the "Serial number" field should read "WT-0001"
    When I open the "New ticket" page
    And I enter in the form:
      | Title       | Webship test keyboard  |
      | Description | Some keys do not work. |
    And I press "Add" in the form
    And I link the computer "Webship test PC" to the ticket
    Then the ticket should list the item "Webship test PC"
    When I open the record of the computer "Webship test PC"
    Then the "Tickets" tab should list "Webship test keyboard"
    Given I am logged in as the "administrator" user
    When I delete the record of the ticket "Webship test keyboard" for good
    And I delete the record of the computer "Webship test PC" for good
    And I open the "Computers" page
    Then the list should not show the row "Webship test PC"
