import { defineConfig } from 'cypress';

export default defineConfig({
  e2e: {
    baseUrl: process.env.CYPRESS_BASE_URL || 'http://localhost:3000',
    supportFile: 'cypress/support/e2e.ts',
    specPattern: 'cypress/e2e/**/*.cy.ts',
    fixturesFolder: 'cypress/fixtures',
    screenshotsFolder: 'cypress/screenshots',
    videosFolder: 'cypress/videos',
    video: true,
    screenshotOnRunFailure: true,
    viewportWidth: 1280,
    viewportHeight: 800,
    defaultCommandTimeout: 10000,
    requestTimeout: 15000,
    responseTimeout: 15000,
    pageLoadTimeout: 30000,
    retries: {
      runMode: 2,    // Retry failed tests twice in CI
      openMode: 0,
    },
    env: {
      apiUrl: process.env.CYPRESS_API_URL || 'http://localhost:4000',
      adminEmail: 'admin@corebank.test',
      adminPassword: 'Admin@1234',
      tellerEmail: 'teller@corebank.test',
      tellerPassword: 'Teller@1234',
      customerEmail: 'alice@corebank.test',
      customerPassword: 'Alice@1234',
    },
    setupNodeEvents(on, config) {
      on('task', {
        log(message: string) {
          console.log(`[CYPRESS TASK] ${message}`);
          return null;
        },
        resetDatabase() {
          const axios = require('axios');
          return axios
            .post(`${config.env.apiUrl}/api/v1/test/reset`)
            .then(() => 'Database reset')
            .catch((err: Error) => { throw new Error(`DB reset failed: ${err.message}`); });
        },
      });
    },
  },
  component: {
    devServer: { framework: 'react', bundler: 'vite' },
  },
});
