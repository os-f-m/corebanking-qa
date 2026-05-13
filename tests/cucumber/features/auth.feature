@smoke @auth
Feature: Authentication
  As a banking system user
  I want to securely login and access my account
  So that I can perform banking operations

  Background:
    Given the database has been reset with seed data
    And I am on the login page

  @positive
  Scenario: Admin logs in successfully
    When I enter email "admin@corebank.test" and password "Admin@1234"
    And I click the Sign In button
    Then I should be redirected to the dashboard
    And I should see the user role as "admin"
    And the navigation should show all menu items

  @positive
  Scenario: Teller logs in with correct credentials
    When I enter email "teller@corebank.test" and password "Teller@1234"
    And I click the Sign In button
    Then I should be redirected to the dashboard
    And I should see the user role as "teller"

  @positive
  Scenario: Customer logs in with correct credentials
    When I enter email "alice@corebank.test" and password "Alice@1234"
    And I click the Sign In button
    Then I should be redirected to the dashboard
    And the navigation should NOT show "Customers" menu item
    And the navigation should NOT show "Audit Logs" menu item

  @negative
  Scenario: Login fails with wrong password
    When I enter email "admin@corebank.test" and password "WrongPassword@99"
    And I click the Sign In button
    Then I should see an error message containing "Invalid credentials"
    And I should remain on the login page

  @negative
  Scenario: Login fails with non-existent email
    When I enter email "nobody@corebank.test" and password "Pass@1234"
    And I click the Sign In button
    Then I should see an error message containing "Invalid credentials"

  @negative
  Scenario: Inactive account cannot login
    When I enter email "carol@corebank.test" and password "Carol@1234"
    And I click the Sign In button
    Then I should see an error message containing "inactive"

  @security
  Scenario: Account locks after 5 failed attempts
    When I attempt login with email "admin@corebank.test" and wrong password 5 times
    Then I should see an error message containing "locked"

  @security
  Scenario: Unauthenticated user is redirected to login
    When I navigate directly to "/dashboard" without logging in
    Then I should be redirected to the login page

  @logout
  Scenario: User can logout successfully
    Given I am logged in as "admin@corebank.test" with password "Admin@1234"
    When I click the logout button
    Then I should be redirected to the login page
    And local storage should not contain an auth token
