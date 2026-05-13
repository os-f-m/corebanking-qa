@regression @transactions
Feature: Transactions
  As an authorized banking user
  I want to perform deposit, withdrawal, and transfer operations
  So that I can manage customer funds accurately

  Background:
    Given the database has been reset with seed data
    And I am logged in as "admin@corebank.test" with password "Admin@1234"

  @deposit @positive
  Scenario: Teller makes a successful deposit
    Given I am logged in as "teller@corebank.test" with password "Teller@1234"
    And I navigate to the deposit page
    When I select account "ACC-1000000001"
    And I enter deposit amount "1000.00"
    And I enter description "Branch cash deposit"
    And I submit the deposit form
    Then I should see a success confirmation
    And the transaction reference number should match pattern "TXN-\d{8}-\d{6}"
    And the account balance should increase by "1000.00"

  @deposit @negative
  Scenario Outline: Deposit validation errors
    Given I navigate to the deposit page
    When I select account "ACC-1000000001"
    And I enter deposit amount "<amount>"
    And I submit the deposit form
    Then I should see validation error "<error>"

    Examples:
      | amount     | error                    |
      | 0          | Amount must be greater   |
      | -100       | Amount must be greater   |
      | 1000001    | Amount exceeds limit     |
      |            | Amount is required       |

  @withdrawal @positive
  Scenario: Customer withdraws from their account
    Given I am logged in as "alice@corebank.test" with password "Alice@1234"
    And I navigate to the withdraw page
    When I select my savings account
    And I enter withdrawal amount "500.00"
    And I submit the withdrawal form
    Then I should see a success confirmation
    And the account balance should decrease by "500.00"

  @withdrawal @negative
  Scenario: Withdrawal fails when insufficient funds
    Given I am logged in as "alice@corebank.test" with password "Alice@1234"
    And I navigate to the withdraw page
    When I select my savings account
    And I enter withdrawal amount "999999.00"
    And I submit the withdrawal form
    Then I should see an error containing "Insufficient funds"
    And the account balance should remain unchanged

  @withdrawal @negative
  Scenario: Customer cannot withdraw from another customer's account
    Given I am logged in as "alice@corebank.test" with password "Alice@1234"
    When I attempt withdrawal from account "ACC-1000000003"
    Then I should receive a "403 Forbidden" error

  @transfer @positive
  Scenario: Internal transfer between accounts
    Given I navigate to the transfer page
    When I select source account "ACC-1000000001"
    And I select destination account "ACC-1000000002"
    And I enter transfer amount "250.00"
    And I submit the transfer form
    Then I should see a success confirmation
    And account "ACC-1000000001" balance should decrease by "250.00"
    And account "ACC-1000000002" balance should increase by "250.00"
    And both transactions should have the same reference number

  @transfer @negative
  Scenario: Cannot transfer to same account
    Given I navigate to the transfer page
    When I select source account "ACC-1000000001"
    And I select destination account "ACC-1000000001"
    Then I should see an error containing "same account"

  @history
  Scenario: Transaction history is paginated
    Given I navigate to transaction history for account "ACC-1000000001"
    Then I should see a list of transactions
    And I should see pagination controls
    And each transaction row should have a reference number
    And each transaction should show a type badge

  @history
  Scenario: Transaction history can be filtered by type
    Given I navigate to transaction history for account "ACC-1000000001"
    When I filter by type "deposit"
    Then all visible transactions should be of type "deposit"
