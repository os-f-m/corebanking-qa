/// <reference types="cypress" />

describe('Authentication', () => {
  beforeEach(() => {
    cy.resetDb();
    cy.visit('/login');
  });

  // ─── Smoke Tests ────────────────────────────────────────────────

  describe('Login Page - Smoke', () => {
    it('should display login form', () => {
      cy.get('[data-testid="login-header"]').should('be.visible');
      cy.get('[data-testid="login-form"]').should('exist');
      cy.get('[data-testid="login-email-input"]').should('be.visible');
      cy.get('[data-testid="login-password-input"]').should('be.visible');
      cy.get('[data-testid="login-submit-button"]').should('be.visible').and('be.disabled');
    });

    it('should have correct page title', () => {
      cy.title().should('contain', 'CoreBanking');
    });

    it('enables submit button when credentials entered', () => {
      cy.get('[data-testid="login-email-input"]').type('test@test.com');
      cy.get('[data-testid="login-password-input"]').type('password');
      cy.get('[data-testid="login-submit-button"]').should('not.be.disabled');
    });
  });

  // ─── Positive Tests ─────────────────────────────────────────────

  describe('Successful Login', () => {
    it('admin can login and see dashboard', () => {
      cy.get('[data-testid="login-email-input"]').type(Cypress.env('adminEmail'));
      cy.get('[data-testid="login-password-input"]').type(Cypress.env('adminPassword'));
      cy.get('[data-testid="login-submit-button"]').click();

      cy.get('[data-testid="login-loading"]').should('be.visible');
      cy.url().should('include', '/dashboard');
      cy.get('[data-testid="dashboard-page"]').should('be.visible');
      cy.get('[data-testid="user-info"]').should('contain', 'admin');
    });

    it('teller can login successfully', () => {
      cy.get('[data-testid="login-email-input"]').type(Cypress.env('tellerEmail'));
      cy.get('[data-testid="login-password-input"]').type(Cypress.env('tellerPassword'));
      cy.get('[data-testid="login-submit-button"]').click();
      cy.url().should('include', '/dashboard');
      cy.get('[data-testid="user-info"]').should('contain', 'teller');
    });

    it('customer can login successfully', () => {
      cy.get('[data-testid="login-email-input"]').type(Cypress.env('customerEmail'));
      cy.get('[data-testid="login-password-input"]').type(Cypress.env('customerPassword'));
      cy.get('[data-testid="login-submit-button"]').click();
      cy.url().should('include', '/dashboard');
    });

    it('quick-login buttons fill credentials', () => {
      cy.get('[data-testid="quick-login-admin"]').click();
      cy.get('[data-testid="login-email-input"]').should('have.value', 'admin@corebank.test');
      cy.get('[data-testid="login-password-input"]').should('have.value', 'Admin@1234');
    });

    it('redirects already-logged-in user from /login to /dashboard', () => {
      cy.loginViaApi(Cypress.env('adminEmail'), Cypress.env('adminPassword'));
      cy.visit('/login');
      cy.url().should('include', '/dashboard');
    });
  });

  // ─── Negative Tests ──────────────────────────────────────────────

  describe('Login Failures', () => {
    it('shows error for wrong password', () => {
      cy.get('[data-testid="login-email-input"]').type(Cypress.env('adminEmail'));
      cy.get('[data-testid="login-password-input"]').type('WrongPassword123!');
      cy.get('[data-testid="login-submit-button"]').click();

      cy.get('[data-testid="login-error"]').should('be.visible')
        .and('contain', 'Invalid credentials');
      cy.url().should('include', '/login');
    });

    it('shows error for non-existent email', () => {
      cy.get('[data-testid="login-email-input"]').type('notexist@corebank.test');
      cy.get('[data-testid="login-password-input"]').type('SomePass@123');
      cy.get('[data-testid="login-submit-button"]').click();

      cy.get('[data-testid="login-error"]').should('be.visible');
    });

    it('shows error for inactive account', () => {
      cy.get('[data-testid="login-email-input"]').type('carol@corebank.test');
      cy.get('[data-testid="login-password-input"]').type('Carol@1234');
      cy.get('[data-testid="login-submit-button"]').click();

      cy.get('[data-testid="login-error"]').should('be.visible')
        .and('contain', 'inactive');
    });

    it('validates email format', () => {
      cy.get('[data-testid="login-email-input"]').type('notanemail');
      cy.get('[data-testid="login-password-input"]').type('Pass@1234');
      cy.get('[data-testid="login-submit-button"]').click();
      // HTML5 validation or our custom error
      cy.get('[data-testid="login-error"]').should('be.visible');
    });

    it('does not expose password in network request', () => {
      cy.interceptApi('POST', '/auth/login', 'loginReq');
      cy.get('[data-testid="login-email-input"]').type(Cypress.env('adminEmail'));
      cy.get('[data-testid="login-password-input"]').type(Cypress.env('adminPassword'));
      cy.get('[data-testid="login-submit-button"]').click();

      cy.wait('@loginReq').then((interception) => {
        // Password should be sent (it's auth), but not echoed in response
        expect(interception.response!.body.data).to.not.have.property('password');
        expect(interception.response!.body.data).to.not.have.property('passwordHash');
      });
    });
  });

  // ─── Logout Tests ────────────────────────────────────────────────

  describe('Logout', () => {
    beforeEach(() => {
      cy.loginViaApi(Cypress.env('adminEmail'), Cypress.env('adminPassword'));
      cy.visit('/dashboard');
    });

    it('logs out and redirects to login', () => {
      cy.get('[data-testid="logout-button"]').click();
      cy.url().should('include', '/login');
    });

    it('clears auth state on logout', () => {
      cy.get('[data-testid="logout-button"]').click();
      cy.window().then((win) => {
        expect(win.localStorage.getItem('corebank_token')).to.be.null;
      });
    });

    it('cannot access protected route after logout', () => {
      cy.get('[data-testid="logout-button"]').click();
      cy.visit('/dashboard');
      cy.url().should('include', '/login');
    });
  });

  // ─── Password Visibility ─────────────────────────────────────────

  describe('Password Visibility Toggle', () => {
    it('toggles password visibility', () => {
      cy.get('[data-testid="login-password-input"]').should('have.attr', 'type', 'password');
      cy.get('[data-testid="toggle-password-visibility"]').click();
      cy.get('[data-testid="login-password-input"]').should('have.attr', 'type', 'text');
      cy.get('[data-testid="toggle-password-visibility"]').click();
      cy.get('[data-testid="login-password-input"]').should('have.attr', 'type', 'password');
    });
  });

  // ─── RBAC Tests ──────────────────────────────────────────────────

  describe('Role-Based Access Control', () => {
    it('customer cannot see Customers nav item', () => {
      cy.loginViaApi(Cypress.env('customerEmail'), Cypress.env('customerPassword'));
      cy.visit('/dashboard');
      cy.get('[data-testid="nav-customers"]').should('not.exist');
    });

    it('admin can see all nav items', () => {
      cy.loginViaApi(Cypress.env('adminEmail'), Cypress.env('adminPassword'));
      cy.visit('/dashboard');
      cy.get('[data-testid="nav-customers"]').should('exist');
      cy.get('[data-testid="nav-audit"]').should('exist');
    });

    it('customer redirected when accessing admin-only page', () => {
      cy.loginViaApi(Cypress.env('customerEmail'), Cypress.env('customerPassword'));
      cy.visit('/audit');
      cy.url().should('include', '/dashboard');
    });
  });
});
