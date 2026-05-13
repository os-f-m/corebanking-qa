/// <reference types="cypress" />

// ─── Custom Commands ──────────────────────────────────────────────────────

Cypress.Commands.add('login', (email: string, password: string) => {
  cy.session(
    [email, password],
    () => {
      cy.visit('/login');
      cy.get('[data-testid="login-email-input"]').clear().type(email);
      cy.get('[data-testid="login-password-input"]').clear().type(password);
      cy.get('[data-testid="login-submit-button"]').click();
      cy.get('[data-testid="dashboard-page"]', { timeout: 10000 }).should('exist');
    },
    {
      validate() {
        cy.visit('/dashboard');
        cy.get('[data-testid="dashboard-page"]').should('exist');
      },
    }
  );
});

Cypress.Commands.add('loginViaApi', (email: string, password: string) => {
  cy.request({
    method: 'POST',
    url: `${Cypress.env('apiUrl')}/api/v1/auth/login`,
    body: { email, password },
  }).then((resp) => {
    const { accessToken, refreshToken, user } = resp.body.data;
    localStorage.setItem('corebank_token', accessToken);
    localStorage.setItem('corebank_refresh', refreshToken);
    localStorage.setItem('corebank_user', JSON.stringify(user));
  });
});

Cypress.Commands.add('resetDb', () => {
  cy.task('resetDatabase');
});

Cypress.Commands.add('getFixtures', () => {
  cy.request(`${Cypress.env('apiUrl')}/api/v1/test/fixtures`).its('body.data');
});

// ─── Accessibility helpers ────────────────────────────────────────────────
Cypress.Commands.add('checkA11y', (context?: string) => {
  // Requires cypress-axe; add if needed
  // cy.injectAxe();
  // cy.checkA11y(context);
});

// ─── Intercept helpers ────────────────────────────────────────────────────
Cypress.Commands.add('interceptApi', (method: string, path: string, alias: string) => {
  cy.intercept(method, `**/api/v1${path}`).as(alias);
});

// ─── Type declarations ────────────────────────────────────────────────────
declare global {
  namespace Cypress {
    interface Chainable {
      login(email: string, password: string): Chainable<void>;
      loginViaApi(email: string, password: string): Chainable<void>;
      resetDb(): Chainable<void>;
      getFixtures(): Chainable<Record<string, unknown>>;
      checkA11y(context?: string): Chainable<void>;
      interceptApi(method: string, path: string, alias: string): Chainable<void>;
    }
  }
}

// ─── Global hooks ─────────────────────────────────────────────────────────

// Consistent viewport
beforeEach(() => {
  cy.viewport(1280, 800);
});

// Ignore specific console errors from 3rd party
Cypress.on('uncaught:exception', (err) => {
  if (err.message.includes('ResizeObserver loop limit exceeded')) return false;
  if (err.message.includes('Non-Error promise rejection captured')) return false;
  return true;
});
