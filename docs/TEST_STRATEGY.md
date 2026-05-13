# CoreBanking QA Platform — Test Strategy

## 1. Objectives

The test strategy for CoreBanking ensures:

- **Correctness**: All banking operations produce accurate, consistent results
- **Security**: Access controls, authentication, and data isolation are enforced
- **Stability**: No flaky tests; all automation is deterministic and reproducible
- **Speed**: Fast feedback loops — unit tests < 30s, full E2E suite < 15 min
- **Coverage**: 75%+ unit/integration coverage; 100% of critical paths have E2E tests

---

## 2. Test Pyramid

```
                    ┌─────────────┐
                    │   E2E Tests  │  15% — Cypress, Playwright, Selenium
                    │  (UI + API)  │  Slow, high confidence, cross-browser
                   ┌┴─────────────┴┐
                   │  Integration  │  25% — Supertest API tests
                   │     Tests     │  Medium speed, service-level confidence
                  ┌┴───────────────┴┐
                  │   Unit Tests    │  60% — Jest
                  │ (pure functions)│  Fast, isolated, highest ROI
                  └─────────────────┘
```

---

## 3. Test Types & Tools

| Type | Tool | Environment | Purpose |
|------|------|-------------|---------|
| Unit | Jest | Node.js | Services, utils, calculations |
| API Integration | Supertest + Jest | In-process | HTTP endpoint behavior |
| E2E UI | Cypress | Chrome | Critical user journeys |
| E2E Cross-browser | Playwright | Chrome/FF/Safari | Browser compatibility |
| BDD | Cucumber.js + Playwright | All | Business scenario validation |
| Mobile | Playwright | Mobile emulation | Responsive layout |
| Accessibility | axe-core via Playwright | Chrome | WCAG 2.1 AA compliance |
| Performance | Playwright timing | Chrome | Page load < 3s |
| Security | npm audit + Jest | Node.js | Dependency CVEs |

---

## 4. Test Environments

```
┌──────────────────────────────────────────────────────┐
│  LOCAL DEV                                           │
│  • docker-compose.yml                                │
│  • SEED_TEST_DATA=true                               │
│  • ENABLE_TEST_ENDPOINTS=true                        │
├──────────────────────────────────────────────────────┤
│  CI (GitHub Actions / Jenkins)                       │
│  • docker-compose.test.yml (isolated ports)          │
│  • Fresh DB per pipeline run                         │
│  • Parallel test suites                              │
├──────────────────────────────────────────────────────┤
│  CLOUD (BrowserStack / Sauce Labs)                   │
│  • Real device / real browser matrix                 │
│  • API URL points to CI test environment             │
└──────────────────────────────────────────────────────┘
```

---

## 5. Determinism Principles

Every test follows these rules:

1. **Known state**: Each test suite calls `POST /api/v1/test/reset` before running
2. **Stable IDs**: All seed data uses fixed, predictable UUIDs (see `SEED_IDS`)
3. **No timing dependencies**: No `sleep()` — use proper waits and health checks
4. **No random data in assertions**: All values come from seeded fixtures
5. **Isolated transactions**: Tests that mutate data use DB rollback or fresh seed
6. **Deterministic ordering**: Tests do not depend on execution order

---

## 6. Test Data Strategy

### Seeded Test Users

| Email | Role | Password | Status |
|-------|------|----------|--------|
| admin@corebank.test | admin | Admin@1234 | Active |
| teller@corebank.test | teller | Teller@1234 | Active |
| auditor@corebank.test | auditor | Auditor@1234 | Active |
| alice@corebank.test | customer | Alice@1234 | Active, KYC approved |
| bob@corebank.test | customer | Bob@1234 | Active, KYC approved |
| carol@corebank.test | customer | Carol@1234 | **Inactive** (for negative tests) |

### Seeded Accounts

| Account Number | Owner | Type | Status | Balance | Notes |
|---------------|-------|------|--------|---------|-------|
| ACC-1000000001 | Alice | Savings | Active | $15,000 | Main test account |
| ACC-1000000002 | Alice | Current | Active | $5,000 | For transfer tests |
| ACC-1000000003 | Bob | Savings | Active | $8,500 | |
| ACC-1000000004 | Carol | Savings | **Frozen** | $200 | For negative tests |

### Test Fixtures API

```bash
GET /api/v1/test/fixtures
# Returns all stable IDs and credentials for test use
```

---

## 7. Critical Test Scenarios (Must-Pass for Release)

### Authentication
- [x] Valid credentials → successful login, token issued
- [x] Invalid credentials → 401, no token
- [x] Inactive account → 403
- [x] 5 failed attempts → account locked
- [x] Expired token → 401 on protected route
- [x] Logout → token revoked, refresh invalidated
- [x] Refresh token rotation works
- [x] Customer cannot access admin-only endpoints

### Transactions
- [x] Deposit: balance increases exactly by deposit amount
- [x] Withdrawal: balance decreases, available balance checked
- [x] Withdrawal with insufficient funds → 400 with clear message
- [x] Transfer is atomic: both accounts updated or neither
- [x] Transfer to same account → 400
- [x] Deposit to frozen account → 400
- [x] Customer cannot withdraw from another's account

### Loans
- [x] EMI calculation formula is correct
- [x] Loan application requires KYC approval
- [x] Approval triggers disbursement to linked account
- [x] Repayment schedule generated correctly

### Data Integrity
- [x] Concurrent deposits don't corrupt balance (row locking)
- [x] Failed transfer leaves no partial state
- [x] All transactions have unique reference numbers
- [x] Audit log created for every sensitive operation

---

## 8. Anti-Patterns to Avoid

| Anti-Pattern | Solution Used |
|-------------|--------------|
| `sleep(3000)` waits | Explicit element waits with `waitFor` |
| Random test data | Fixed SEED_IDS constants |
| Global mutable state | DB reset via `/test/reset` |
| Test order dependency | Each suite seeds independently |
| Hardcoded IDs in tests | Import from `SEED_IDS` |
| `any()` type in assertions | Typed response schemas |
| Ignoring network errors | Explicit status code assertions |

---

## 9. CI/CD Test Execution

### Pipeline Stages (Jenkins / GitHub Actions)

```
1. Install & Lint           (~2 min)
2. Unit Tests + Coverage    (~3 min)
3. Build Docker Images      (~5 min)
4. Start Test Environment   (~2 min)
5. API Integration Tests    (~3 min)
6. E2E Tests (parallel)     (~10 min)
   ├── Cypress Chrome
   ├── Playwright Firefox
   ├── Playwright WebKit
   └── Cucumber BDD
7. Mobile Tests             (~5 min)
8. Accessibility Tests      (~3 min)
9. Reports & Artifacts      (~1 min)
─────────────────────────────────
Total:                      ~34 min
```

### Test Retry Policy

- Unit tests: No retry (they must be deterministic)
- API tests: No retry
- E2E tests: Retry 2x in CI (to handle transient browser issues)
- Cucumber: Retry 1x

---

## 10. Cross-Browser Matrix

| Browser | Desktop | Mobile | Tool |
|---------|---------|--------|------|
| Chrome (latest) | ✅ | ✅ | Cypress + Playwright |
| Firefox (latest) | ✅ | ❌ | Playwright |
| Safari (latest) | ✅ | ✅ | Playwright WebKit |
| Edge (latest) | ✅ | ❌ | Selenium |
| Chrome (mobile) | ❌ | ✅ | Playwright |
| Safari (iOS) | ❌ | ✅ | Playwright |

---

## 11. Cloud Testing Configuration

### BrowserStack

```bash
# Set credentials
export BROWSERSTACK_USERNAME=your_user
export BROWSERSTACK_ACCESS_KEY=your_key

# Run Cypress on BrowserStack
npm run cypress:browserstack

# Run Playwright on BrowserStack
npm run playwright:browserstack
```

### Sauce Labs

```bash
export SAUCE_USERNAME=your_user
export SAUCE_ACCESS_KEY=your_key
npm run test:saucelabs
```

### Selenium Grid (self-hosted)

```bash
# Start grid
docker compose -f docker-compose.test.yml up -d selenium-hub selenium-chrome selenium-firefox

# Run tests against grid
SELENIUM_HUB_URL=http://localhost:4444/wd/hub npm run test:selenium-grid
```

---

## 12. Coverage Requirements

| Module | Minimum Coverage |
|--------|-----------------|
| Auth Service | 90% |
| Transactions | 85% |
| Accounts | 80% |
| Loans | 80% |
| Customers | 75% |
| Audit | 70% |
| Overall | 75% |

Coverage is enforced in CI — builds fail if thresholds are not met.
