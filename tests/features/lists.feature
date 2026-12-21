@lists
Feature: Searching the lists and reading their rows

  Scenario: The computers are searched and their rows read
    Given I am logged in as the "technician" user
    When I open the "Computers" page
    Then the list should show 2 rows
    When I look up "0042" in the list
    Then the list should show 1 row
    And the list should show the row "LAPTOP-0042"
    And the list should not show the row "DESKTOP-0007"
    And the list should show a row with:
      | Name          | LAPTOP-0042  |
      | Serial number | EX-0042-2026 |
      | Type          | Laptop       |
      | Location      | Head office  |
    When I look up "nothing like this" in the list
    Then the list should show no rows

  Scenario: A row of the list is opened
    Given I am logged in as the "technician" user
    When I open the "Computers" page
    And I open the row "DESKTOP-0007"
    Then the page should show the record "DESKTOP-0007"
    And the "Serial number" field should read "EX-0007-2026"
    And the "Inventory number" field should read "INV-0007"

  Scenario: The tickets are searched by their title
    Given I am logged in as the "technician" user
    When I open the "Tickets" page
    And I look up "laptop" in the list
    Then the list should show the row "The laptop does not start"
