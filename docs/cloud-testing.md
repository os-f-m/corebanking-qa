# ─────────────────────────────────────────────────────────────────────────────
# CoreBanking — Cross-Browser & Cloud Testing Configuration
# ─────────────────────────────────────────────────────────────────────────────

## BrowserStack Cypress configuration
## File: tests/cypress/browserstack.json

{
  "auth": {
    "username": "${BROWSERSTACK_USERNAME}",
    "access_key": "${BROWSERSTACK_ACCESS_KEY}"
  },
  "browsers": [
    {
      "browser": "chrome",
      "os": "Windows 10",
      "versions": ["latest", "latest-1"]
    },
    {
      "browser": "firefox",
      "os": "Windows 10",
      "versions": ["latest"]
    },
    {
      "browser": "edge",
      "os": "Windows 11",
      "versions": ["latest"]
    },
    {
      "browser": "safari",
      "os": "OS X Ventura",
      "versions": ["latest"]
    }
  ],
  "run_settings": {
    "cypress_config_file": "./cypress.config.ts",
    "project_name": "CoreBanking QA Platform",
    "build_name": "Build #${BUILD_NUMBER}",
    "parallels": 4,
    "npm_dependencies": {
      "cypress": "13.6.0"
    }
  },
  "connection_settings": {
    "local": true,
    "local_identifier": "corebank-${BUILD_NUMBER}"
  }
}
