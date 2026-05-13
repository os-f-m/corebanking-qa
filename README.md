# 🏦 CoreBanking QA Platform

> A lightweight, production-style Core Banking Application built for QA Automation, CI/CD Pipelines, and Cross-Platform Cloud Testing.

[![CI Status](https://img.shields.io/badge/CI-Passing-brightgreen)](./Jenkinsfile)
[![Coverage](https://img.shields.io/badge/Coverage-85%25-green)](./tests)
[![Docker](https://img.shields.io/badge/Docker-Ready-blue)](./docker-compose.yml)
[![OpenAPI](https://img.shields.io/badge/API-OpenAPI%203.0-orange)](./docs/openapi.yml)

---

## 📋 Table of Contents

- [Architecture Overview](#architecture-overview)
- [Technology Stack](#technology-stack)
- [Quick Start](#quick-start)
- [Environment Configuration](#environment-configuration)
- [API Documentation](#api-documentation)
- [Database Schema](#database-schema)
- [Test Strategy](#test-strategy)
- [Running Tests](#running-tests)
- [CI/CD Pipeline](#cicd-pipeline)
- [Cloud Execution](#cloud-execution)
- [Project Structure](#project-structure)

---

## Architecture Overview

```
┌──────────────────────────────────────────────────────────────┐
│                        CLIENTS                                │
│  Browser (React SPA)  │  Postman / API Clients  │  Test Runners│
└───────────────┬────────────────┬───────────────────────────────┘
                │                │
                ▼                ▼
┌──────────────────────────────────────────────────────────────┐
│                    NGINX Reverse Proxy                        │
│              (Port 80/443 → Frontend + API)                   │
└───────────────┬────────────────────────────────────────────────┘
                │
        ┌───────┴─────────┐
        ▼                 ▼
┌──────────────┐  ┌───────────────────────────────────────────┐
│   React SPA  │  │           Node.js / Express API            │
│   Port 3000  │  │              Port 4000                     │
│  TypeScript  │  │  ┌────────┐ ┌──────────┐ ┌────────────┐  │
│  Tailwind    │  │  │  Auth  │ │ Customers│ │  Accounts  │  │
└──────────────┘  │  ├────────┤ ├──────────┤ ├────────────┤  │
                  │  │  TXN   │ │  Loans   │ │   Audit    │  │
                  │  └────────┘ └──────────┘ └────────────┘  │
                  └───────────────────┬────────────────────────┘
                                      │
                    ┌─────────────────┼───────────────────┐
                    ▼                 ▼                    ▼
             ┌────────────┐  ┌──────────────┐  ┌──────────────────┐
             │ PostgreSQL  │  │    Redis      │  │   File Storage   │
             │  Port 5432  │  │  Port 6379    │  │  (Logs/Reports)  │
             └────────────┘  └──────────────┘  └──────────────────┘
```

---

## Technology Stack

| Layer | Technology | Version |
|-------|-----------|---------|
| **Backend** | Node.js + Express + TypeScript | 20.x / 4.x |
| **Frontend** | React + TypeScript + Tailwind | 18.x |
| **Database** | PostgreSQL | 16.x |
| **Cache/Session** | Redis | 7.x |
| **Auth** | JWT (jsonwebtoken) | - |
| **ORM** | Knex.js + pg | - |
| **Containerization** | Docker + Docker Compose | - |
| **API Docs** | OpenAPI 3.0 / Swagger UI | - |
| **E2E Testing** | Cypress, Playwright, Selenium | - |
| **BDD Testing** | Cucumber.js | - |
| **CI/CD** | Jenkins + GitHub Actions | - |
| **Logging** | Winston + Morgan | - |

---

## Quick Start

### Prerequisites

- Docker Desktop ≥ 24.x
- Node.js ≥ 20.x (for local dev)
- Git

### 1. Clone & Configure

```bash
git clone https://github.com/your-org/banking-app.git
cd banking-app
cp .env.example .env
```

### 2. Start with Docker (Recommended)

```bash
# Start all services
docker compose up -d

# Watch logs
docker compose logs -f

# Services available at:
# Frontend  → http://localhost:3000
# API       → http://localhost:4000
# Swagger   → http://localhost:4000/api-docs
# pgAdmin   → http://localhost:5050
```

### 3. Seed Test Data

```bash
# Seed database with deterministic test data
docker compose exec backend npm run db:seed

# Reset database (for test reruns)
docker compose exec backend npm run db:reset

# Run all migrations fresh
docker compose exec backend npm run db:migrate
```

### 4. Local Development (Without Docker)

```bash
# Start PostgreSQL and Redis via Docker only
docker compose up -d postgres redis

# Backend
cd backend
npm install
cp .env.example .env
npm run dev

# Frontend (new terminal)
cd frontend
npm install
npm run dev
```

---

## Default Credentials

| Role | Email | Password |
|------|-------|----------|
| **Admin** | admin@corebank.test | Admin@1234 |
| **Teller** | teller@corebank.test | Teller@1234 |
| **Customer** | customer@corebank.test | Customer@1234 |
| **Auditor** | auditor@corebank.test | Auditor@1234 |

> ⚠️ These are seeded test credentials. Never use in production.

---

## Environment Configuration

```bash
# .env.example
NODE_ENV=development
PORT=4000
FRONTEND_URL=http://localhost:3000

# Database
DB_HOST=localhost
DB_PORT=5432
DB_NAME=corebank
DB_USER=corebank_user
DB_PASSWORD=corebank_pass

# Redis
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=

# JWT
JWT_SECRET=your-256-bit-secret-change-in-production
JWT_EXPIRES_IN=8h
JWT_REFRESH_EXPIRES_IN=7d

# Rate Limiting
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX=100

# Session
SESSION_TIMEOUT_MINUTES=30

# Logging
LOG_LEVEL=info
LOG_FORMAT=json

# Test Mode
SEED_TEST_DATA=true
ENABLE_TEST_ENDPOINTS=true
```

---

## API Documentation

Swagger UI is available at: **http://localhost:4000/api-docs**

Key endpoints:

```
POST   /api/v1/auth/login
POST   /api/v1/auth/logout
POST   /api/v1/auth/refresh

GET    /api/v1/customers
POST   /api/v1/customers
GET    /api/v1/customers/:id

GET    /api/v1/accounts
POST   /api/v1/accounts
GET    /api/v1/accounts/:id/balance
GET    /api/v1/accounts/:id/statement

POST   /api/v1/transactions/deposit
POST   /api/v1/transactions/withdraw
POST   /api/v1/transactions/transfer
GET    /api/v1/transactions/:accountId/history

POST   /api/v1/loans/apply
GET    /api/v1/loans/:id
POST   /api/v1/loans/:id/repayment

GET    /api/v1/audit/logs
GET    /api/v1/health
GET    /api/v1/metrics
```

---

## Test Strategy

See [docs/TEST_STRATEGY.md](./docs/TEST_STRATEGY.md) for the full strategy.

### Test Pyramid

```
        ┌──────────┐
        │   E2E    │  ← Cypress / Playwright (15%)
        │   Tests  │
       ┌┴──────────┴┐
       │ Integration│  ← Supertest API Tests (25%)
       │   Tests    │
      ┌┴────────────┴┐
      │  Unit Tests  │  ← Jest (60%)
      └──────────────┘
```

---

## Running Tests

```bash
# All tests via Docker
docker compose -f docker-compose.test.yml up --abort-on-container-exit

# Unit tests
cd backend && npm test

# API tests (Supertest)
cd backend && npm run test:api

# Cypress E2E
cd tests/cypress && npm run cypress:run

# Playwright
cd tests/playwright && npx playwright test

# Selenium
cd tests/selenium && npm test

# Cucumber BDD
cd tests/cucumber && npm test

# Cross-browser (BrowserStack)
BROWSERSTACK_USERNAME=x BROWSERSTACK_ACCESS_KEY=y \
  cd tests/cypress && npm run cypress:browserstack
```

---

## CI/CD Pipeline

```
Jenkins Pipeline Stages:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  1. Checkout
  2. Install Dependencies (parallel)
  3. Lint & Type Check (parallel)
  4. Unit Tests + Coverage
  5. Build Docker Images
  6. Start Test Environment
  7. DB Migrations + Seed
  8. API Integration Tests
  9. E2E Tests (parallel)
     ├── Cypress (Chrome)
     ├── Playwright (Firefox)
     └── Selenium (Edge)
 10. Accessibility Tests
 11. Performance Tests
 12. Publish Reports + Screenshots
 13. Cleanup
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
```

---

## Cloud Execution

### BrowserStack

```bash
export BROWSERSTACK_USERNAME=your_username
export BROWSERSTACK_ACCESS_KEY=your_key
npm run test:browserstack
```

### Sauce Labs

```bash
export SAUCE_USERNAME=your_username
export SAUCE_ACCESS_KEY=your_key
npm run test:saucelabs
```

### Selenium Grid

```bash
# Start grid
docker compose -f docker-compose.grid.yml up -d

# Run tests against grid
SELENIUM_HUB_URL=http://localhost:4444/wd/hub npm run test:grid
```

---

## Project Structure

```
banking-app/
├── backend/                  # Node.js API
│   ├── src/
│   │   ├── config/           # App configuration
│   │   ├── middleware/       # Auth, logging, validation
│   │   ├── modules/          # Feature modules
│   │   │   ├── auth/
│   │   │   ├── customers/
│   │   │   ├── accounts/
│   │   │   ├── transactions/
│   │   │   ├── loans/
│   │   │   ├── audit/
│   │   │   └── health/
│   │   ├── database/
│   │   │   ├── migrations/
│   │   │   └── seeds/
│   │   └── utils/
│   ├── Dockerfile
│   └── package.json
├── frontend/                 # React SPA
│   ├── src/
│   │   ├── components/
│   │   ├── hooks/
│   │   ├── services/
│   │   ├── store/
│   │   └── types/
│   ├── Dockerfile
│   └── package.json
├── tests/
│   ├── cypress/              # Cypress E2E
│   ├── playwright/           # Playwright tests
│   ├── selenium/             # Selenium WebDriver
│   └── cucumber/             # BDD Cucumber
├── database/
│   ├── migrations/
│   └── seeds/
├── docs/
│   ├── openapi.yml
│   ├── architecture.md
│   └── TEST_STRATEGY.md
├── .github/workflows/        # GitHub Actions
├── .jenkins/                 # Jenkinsfile
├── scripts/                  # Utility scripts
├── docker-compose.yml
├── docker-compose.test.yml
└── README.md
```
