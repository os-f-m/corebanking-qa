import { test as base, Page, APIRequestContext, expect } from '@playwright/test';
import axios from 'axios';

const API_URL = process.env.API_URL || 'http://localhost:4000';

export interface BankingFixtures {
  adminPage: Page;
  tellerPage: Page;
  customerPage: Page;
  apiToken: (role: string) => Promise<string>;
}

// ─── API helper for seeding ───────────────────────────────────────────────
async function getToken(email: string, password: string): Promise<string> {
  const res = await axios.post(`${API_URL}/api/v1/auth/login`, { email, password });
  return res.data.data.accessToken;
}

async function loginPage(page: Page, email: string, password: string) {
  await page.goto('/login');
  await page.getByTestId('login-email-input').fill(email);
  await page.getByTestId('login-password-input').fill(password);
  await page.getByTestId('login-submit-button').click();
  await page.waitForURL('**/dashboard', { timeout: 10_000 });
}

// ─── Extended test with fixtures ─────────────────────────────────────────
export const test = base.extend<BankingFixtures>({
  adminPage: async ({ browser }, use) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await loginPage(page, 'admin@corebank.test', 'Admin@1234');
    await use(page);
    await context.close();
  },

  tellerPage: async ({ browser }, use) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await loginPage(page, 'teller@corebank.test', 'Teller@1234');
    await use(page);
    await context.close();
  },

  customerPage: async ({ browser }, use) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await loginPage(page, 'alice@corebank.test', 'Alice@1234');
    await use(page);
    await context.close();
  },

  apiToken: async ({}, use) => {
    await use(async (role: string) => {
      const creds: Record<string, { email: string; password: string }> = {
        admin: { email: 'admin@corebank.test', password: 'Admin@1234' },
        teller: { email: 'teller@corebank.test', password: 'Teller@1234' },
        customer: { email: 'alice@corebank.test', password: 'Alice@1234' },
      };
      return getToken(creds[role].email, creds[role].password);
    });
  },
});

export { expect };
