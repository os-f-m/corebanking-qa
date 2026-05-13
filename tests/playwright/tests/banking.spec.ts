import { test, expect } from '../fixtures/banking.fixtures';

// ─── Cross-Browser Login Tests ────────────────────────────────────────────
test.describe('Login - Cross Browser', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
  });

  test('login page renders correctly', async ({ page }) => {
    await expect(page.getByTestId('login-header')).toBeVisible();
    await expect(page.getByTestId('login-form')).toBeVisible();
    await expect(page.getByTestId('login-email-input')).toBeVisible();
    await expect(page.getByTestId('login-password-input')).toBeVisible();
    await expect(page.getByTestId('login-submit-button')).toBeVisible();
    await expect(page.getByTestId('login-submit-button')).toBeDisabled();
  });

  test('admin login succeeds', async ({ page }) => {
    await page.getByTestId('login-email-input').fill('admin@corebank.test');
    await page.getByTestId('login-password-input').fill('Admin@1234');
    await page.getByTestId('login-submit-button').click();

    await page.waitForURL('**/dashboard', { timeout: 10_000 });
    await expect(page.getByTestId('dashboard-page')).toBeVisible();
    await expect(page.getByTestId('user-info')).toContainText('admin');
  });

  test('invalid credentials shows error', async ({ page }) => {
    await page.getByTestId('login-email-input').fill('admin@corebank.test');
    await page.getByTestId('login-password-input').fill('WrongPass@123');
    await page.getByTestId('login-submit-button').click();

    await expect(page.getByTestId('login-error')).toBeVisible();
    await expect(page.getByTestId('login-error')).toContainText('Invalid credentials');
    await expect(page).toHaveURL(/.*login/);
  });

  test('password toggle works', async ({ page }) => {
    const passwordInput = page.getByTestId('login-password-input');
    await expect(passwordInput).toHaveAttribute('type', 'password');

    await page.getByTestId('toggle-password-visibility').click();
    await expect(passwordInput).toHaveAttribute('type', 'text');

    await page.getByTestId('toggle-password-visibility').click();
    await expect(passwordInput).toHaveAttribute('type', 'password');
  });

  test('submit button enabled only when both fields filled', async ({ page }) => {
    const btn = page.getByTestId('login-submit-button');
    await expect(btn).toBeDisabled();

    await page.getByTestId('login-email-input').fill('test@test.com');
    await expect(btn).toBeDisabled(); // still disabled - no password

    await page.getByTestId('login-password-input').fill('Pass@123');
    await expect(btn).toBeEnabled();
  });
});

// ─── Dashboard Tests ──────────────────────────────────────────────────────
test.describe('Dashboard', () => {
  test('admin dashboard shows all KPI cards', async ({ adminPage: page }) => {
    await page.goto('/dashboard');

    await expect(page.getByTestId('kpi-total-balance')).toBeVisible();
    await expect(page.getByTestId('kpi-active-accounts')).toBeVisible();
    await expect(page.getByTestId('kpi-active-loans')).toBeVisible();
    await expect(page.getByTestId('kpi-pending-reviews')).toBeVisible();
  });

  test('admin sees all navigation items', async ({ adminPage: page }) => {
    await page.goto('/dashboard');
    await expect(page.getByTestId('nav-dashboard')).toBeVisible();
    await expect(page.getByTestId('nav-customers')).toBeVisible();
    await expect(page.getByTestId('nav-accounts')).toBeVisible();
    await expect(page.getByTestId('nav-transactions')).toBeVisible();
    await expect(page.getByTestId('nav-loans')).toBeVisible();
    await expect(page.getByTestId('nav-audit')).toBeVisible();
  });

  test('customer does not see admin-only nav items', async ({ customerPage: page }) => {
    await page.goto('/dashboard');
    await expect(page.getByTestId('nav-customers')).not.toBeVisible();
    await expect(page.getByTestId('nav-audit')).not.toBeVisible();
  });

  test('quick actions are role-appropriate', async ({ tellerPage: page }) => {
    await page.goto('/dashboard');
    await expect(page.getByTestId('quick-deposit')).toBeVisible();
    await expect(page.getByTestId('quick-transfer')).toBeVisible();
  });

  test('accounts summary loads', async ({ customerPage: page }) => {
    await page.goto('/dashboard');
    await expect(page.getByTestId('accounts-summary')).toBeVisible();
    // Wait for loading to finish (no skeleton)
    await expect(page.locator('.skeleton')).toHaveCount(0, { timeout: 8000 });
  });
});

// ─── Accounts Tests ───────────────────────────────────────────────────────
test.describe('Accounts', () => {
  test('displays accounts list', async ({ adminPage: page }) => {
    await page.goto('/accounts');
    await expect(page.getByTestId('accounts-page')).toBeVisible();
  });

  test('account detail shows balance', async ({ adminPage: page }) => {
    await page.goto('/accounts');
    await page.getByTestId('account-row').first().click();
    await expect(page.getByTestId('account-balance-value')).toBeVisible();
    await expect(page.getByTestId('account-balance-value')).toContainText('$');
  });

  test('teller can open new account', async ({ tellerPage: page }) => {
    await page.goto('/accounts');
    await page.getByTestId('open-account-button').click();
    await expect(page.getByTestId('open-account-form')).toBeVisible();
  });
});

// ─── Mobile Responsive Tests ──────────────────────────────────────────────
test.describe('Mobile Responsive', () => {
  test.use({ viewport: { width: 390, height: 844 } }); // iPhone 14

  test('login page is usable on mobile', async ({ page }) => {
    await page.goto('/login');
    await expect(page.getByTestId('login-form')).toBeVisible();
    await expect(page.getByTestId('login-email-input')).toBeVisible();
    await expect(page.getByTestId('login-password-input')).toBeVisible();
    await expect(page.getByTestId('login-submit-button')).toBeVisible();
  });

  test('dashboard is readable on mobile', async ({ page }) => {
    await page.goto('/login');
    await page.getByTestId('login-email-input').fill('admin@corebank.test');
    await page.getByTestId('login-password-input').fill('Admin@1234');
    await page.getByTestId('login-submit-button').click();
    await page.waitForURL('**/dashboard');
    await expect(page.getByTestId('dashboard-page')).toBeVisible();
    await expect(page.getByTestId('kpi-grid')).toBeVisible();
  });
});

// ─── Accessibility Tests ──────────────────────────────────────────────────
test.describe('Accessibility', () => {
  test('login form has proper labels', async ({ page }) => {
    await page.goto('/login');
    await expect(page.locator('label[for="email"]')).toBeVisible();
    await expect(page.locator('label[for="password"]')).toBeVisible();
  });

  test('error messages use role=alert', async ({ page }) => {
    await page.goto('/login');
    await page.getByTestId('login-email-input').fill('bad@test.com');
    await page.getByTestId('login-password-input').fill('Wrong@1234');
    await page.getByTestId('login-submit-button').click();
    await expect(page.locator('[role="alert"]')).toBeVisible();
  });

  test('navigation has accessible labels', async ({ page }) => {
    await page.goto('/login');
    await page.getByTestId('login-email-input').fill('admin@corebank.test');
    await page.getByTestId('login-password-input').fill('Admin@1234');
    await page.getByTestId('login-submit-button').click();
    await page.waitForURL('**/dashboard');
    await expect(page.locator('nav[aria-label="Breadcrumb"]')).toBeVisible();
  });

  test('interactive elements are keyboard navigable', async ({ page }) => {
    await page.goto('/login');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    const focused = page.locator(':focus');
    await expect(focused).toBeVisible();
  });
});

// ─── Performance / Load Tests ─────────────────────────────────────────────
test.describe('Performance', () => {
  test('login page loads in under 3 seconds', async ({ page }) => {
    const startTime = Date.now();
    await page.goto('/login');
    await page.getByTestId('login-form').waitFor();
    const elapsed = Date.now() - startTime;
    expect(elapsed).toBeLessThan(3000);
  });

  test('dashboard loads in under 5 seconds after login', async ({ adminPage: page }) => {
    const startTime = Date.now();
    await page.goto('/dashboard');
    await page.getByTestId('dashboard-page').waitFor();
    const elapsed = Date.now() - startTime;
    expect(elapsed).toBeLessThan(5000);
  });
});
