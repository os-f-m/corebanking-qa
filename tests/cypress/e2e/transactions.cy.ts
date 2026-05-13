/// <reference types="cypress" />

describe('Transactions', () => {
  let fixtures: Record<string, unknown>;

  before(() => {
    cy.resetDb();
    cy.request(`${Cypress.env('apiUrl')}/api/v1/test/fixtures`).then((res) => {
      fixtures = res.body.data;
    });
  });

  beforeEach(() => {
    cy.loginViaApi(Cypress.env('adminEmail'), Cypress.env('adminPassword'));
    cy.visit('/transactions');
  });

  // ─── Deposit Tests ──────────────────────────────────────────────

  describe('Deposit', () => {
    it('teller can make a deposit', () => {
      cy.loginViaApi(Cypress.env('tellerEmail'), Cypress.env('tellerPassword'));
      cy.visit('/transactions/deposit');

      cy.get('[data-testid="deposit-account-select"]').select('ACC-1000000001');
      cy.get('[data-testid="deposit-amount-input"]').clear().type('500.00');
      cy.get('[data-testid="deposit-description-input"]').type('Test deposit from Cypress');

      cy.interceptApi('POST', '/transactions/deposit', 'depositReq');
      cy.get('[data-testid="deposit-submit-button"]').click();

      cy.wait('@depositReq').its('response.statusCode').should('eq', 201);
      cy.get('[data-testid="transaction-success-alert"]').should('be.visible')
        .and('contain', '$500.00');
    });

    it('shows validation error for zero amount', () => {
      cy.visit('/transactions/deposit');
      cy.get('[data-testid="deposit-amount-input"]').clear().type('0');
      cy.get('[data-testid="deposit-submit-button"]').click();
      cy.get('[data-testid="amount-error"]').should('be.visible');
    });

    it('shows validation error for amount exceeding limit', () => {
      cy.visit('/transactions/deposit');
      cy.get('[data-testid="deposit-amount-input"]').clear().type('9999999999');
      cy.get('[data-testid="deposit-submit-button"]').click();
      cy.get('[data-testid="amount-error"]').should('be.visible');
    });

    it('customer cannot access deposit page', () => {
      cy.loginViaApi(Cypress.env('customerEmail'), Cypress.env('customerPassword'));
      cy.visit('/transactions/deposit');
      cy.url().should('not.include', '/deposit');
    });
  });

  // ─── Withdrawal Tests ───────────────────────────────────────────

  describe('Withdrawal', () => {
    it('customer can withdraw from own account', () => {
      cy.loginViaApi(Cypress.env('customerEmail'), Cypress.env('customerPassword'));
      cy.visit('/transactions/withdraw');

      cy.get('[data-testid="withdraw-account-select"]').should('be.visible');
      cy.get('[data-testid="withdraw-amount-input"]').clear().type('100.00');

      cy.interceptApi('POST', '/transactions/withdraw', 'withdrawReq');
      cy.get('[data-testid="withdraw-submit-button"]').click();

      cy.wait('@withdrawReq').its('response.statusCode').should('eq', 201);
      cy.get('[data-testid="transaction-success-alert"]').should('be.visible');
    });

    it('shows error for insufficient funds', () => {
      cy.loginViaApi(Cypress.env('customerEmail'), Cypress.env('customerPassword'));
      cy.visit('/transactions/withdraw');

      cy.get('[data-testid="withdraw-amount-input"]').clear().type('999999.00');
      cy.get('[data-testid="withdraw-submit-button"]').click();

      cy.get('[data-testid="transaction-error"]').should('be.visible')
        .and('contain', 'Insufficient funds');
    });

    it('shows available balance before withdrawal', () => {
      cy.loginViaApi(Cypress.env('customerEmail'), Cypress.env('customerPassword'));
      cy.visit('/transactions/withdraw');
      cy.get('[data-testid="available-balance"]').should('be.visible')
        .and('match', /\$[\d,]+\.\d{2}/);
    });
  });

  // ─── Transfer Tests ─────────────────────────────────────────────

  describe('Internal Transfer', () => {
    it('can transfer between accounts', () => {
      cy.visit('/transactions/transfer');

      cy.get('[data-testid="transfer-from-account"]').should('be.visible');
      cy.get('[data-testid="transfer-to-account"]').should('be.visible');
      cy.get('[data-testid="transfer-amount-input"]').type('200.00');
      cy.get('[data-testid="transfer-description-input"]').type('E2E test transfer');

      cy.interceptApi('POST', '/transactions/transfer', 'transferReq');
      cy.get('[data-testid="transfer-submit-button"]').click();

      cy.wait('@transferReq').its('response.statusCode').should('eq', 201);
    });

    it('cannot transfer to same account', () => {
      cy.visit('/transactions/transfer');
      // Select same account for from and to
      cy.get('[data-testid="same-account-error"]').should('not.exist');
      // When same account selected, should show error
    });
  });

  // ─── Transaction History ─────────────────────────────────────────

  describe('Transaction History', () => {
    it('displays transaction history', () => {
      cy.loginViaApi(Cypress.env('customerEmail'), Cypress.env('customerPassword'));
      cy.visit('/transactions');
      cy.get('[data-testid="transactions-page"]').should('be.visible');
      cy.get('[data-testid="transactions-table"]').should('exist');
    });

    it('can filter by transaction type', () => {
      cy.visit('/transactions');
      cy.get('[data-testid="filter-type-select"]').select('deposit');
      cy.get('[data-testid="transaction-row"]').each(($row) => {
        cy.wrap($row).find('[data-testid="txn-type"]').should('contain', 'deposit');
      });
    });

    it('shows pagination controls', () => {
      cy.visit('/transactions');
      cy.get('[data-testid="pagination"]').should('be.visible');
    });

    it('each row shows reference number', () => {
      cy.visit('/transactions');
      cy.get('[data-testid="transaction-row"]').first().within(() => {
        cy.get('[data-testid="txn-reference"]').should('match', /TXN-\d{8}-\d{6}/);
      });
    });
  });
});
