@knowledge
Feature: The knowledge base
  An article made by a scenario is removed at its end.

  Scenario: A technician reads an article
    Given I am logged in as the "technician" user
    When I open the "Knowledge base" page
    And I search the articles for "password"
    Then the articles list should offer "How to reset your password"
    When I open the article "How to reset your password"
    Then the article should be titled "How to reset your password"
    And the article should say "Forgotten password?"

  Scenario: An article is written and deleted
    Given I am logged in as the "administrator" user
    When I write the article "Webship test article" saying "Restart the router first."
    Then the article should say "Restart the router first."
    When I open the "Knowledge base" page
    Then the articles list should offer "Webship test article"
    When I open the article "Webship test article"
    And I delete the article
    And I open the "Knowledge base" page
    Then the articles list should not offer "Webship test article"
