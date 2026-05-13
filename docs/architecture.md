# CoreBanking QA Platform — Architecture & ERD

## System Architecture

```
┌──────────────────────────────────────────────────────────────────────┐
│                           CLIENTS                                     │
│                                                                       │
│  ┌──────────────┐  ┌─────────────────┐  ┌────────────────────────┐  │
│  │  React SPA   │  │  Postman / curl  │  │  Test Runners          │  │
│  │  (Browser)   │  │  (API clients)   │  │  Cypress / Playwright  │  │
│  └──────┬───────┘  └────────┬─────────┘  └──────────┬─────────────┘  │
└─────────┼────────────────────┼────────────────────────┼───────────────┘
          │ HTTP/WS            │ REST                   │ HTTP
          ▼                    ▼                        ▼
┌──────────────────────────────────────────────────────────────────────┐
│                     Express API Server (Port 4000)                    │
│                                                                       │
│  ┌─────────────────────────────────────────────────────────────────┐ │
│  │                    Middleware Stack                               │ │
│  │  Helmet → CORS → Rate Limit → RequestLogger → Auth → Routes      │ │
│  └─────────────────────────────────────────────────────────────────┘ │
│                                                                       │
│  ┌──────────┐ ┌───────────┐ ┌──────────┐ ┌────────┐ ┌───────────┐  │
│  │   Auth   │ │ Customers │ │ Accounts │ │  TXN   │ │   Loans   │  │
│  │  Module  │ │  Module   │ │  Module  │ │ Module │ │  Module   │  │
│  └──────────┘ └───────────┘ └──────────┘ └────────┘ └───────────┘  │
│                                                                       │
│  ┌──────────┐ ┌───────────┐ ┌──────────────────────────────────────┐│
│  │  Audit   │ │  Notify   │ │           Health / Metrics            ││
│  │  Module  │ │  Module   │ │  /health  /health/ready  /metrics    ││
│  └──────────┘ └───────────┘ └──────────────────────────────────────┘│
└──────────────────────────┬───────────────────────────────────────────┘
                           │
          ┌────────────────┼───────────────────┐
          ▼                ▼                   ▼
┌──────────────┐  ┌──────────────┐  ┌─────────────────────┐
│  PostgreSQL  │  │    Redis     │  │  Winston Log Files  │
│  (Port 5432) │  │  (Port 6379) │  │  ./logs/*.log       │
│              │  │              │  │                     │
│  Primary DB  │  │  Sessions    │  │  audit-YYYY-MM-DD   │
│  All entities│  │  JWT blocklist│  │  combined-*.log     │
│  ACID txns  │  │  Rate limit  │  │  error-*.log        │
└──────────────┘  └──────────────┘  └─────────────────────┘
```

---

## Entity Relationship Diagram

```
USERS
━━━━━━━━━━━━━━━━━━━━━
PK  id            UUID
    email         VARCHAR(255) UNIQUE
    password_hash VARCHAR(255)
    first_name    VARCHAR(100)
    last_name     VARCHAR(100)
    phone         VARCHAR(20)
    role          ENUM(admin,teller,customer,auditor)
    status        ENUM(active,inactive,locked)
    failed_login_attempts INT
    locked_until  TIMESTAMP
    last_login_at TIMESTAMP
    created_at    TIMESTAMP
    updated_at    TIMESTAMP
         │
         │ 1:1
         ▼
CUSTOMERS
━━━━━━━━━━━━━━━━━━━━━
PK  id              UUID
FK  user_id         UUID → users.id
    customer_number VARCHAR(20) UNIQUE
    date_of_birth   DATE
    national_id     VARCHAR(50) UNIQUE
    address_line1   VARCHAR(255)
    city            VARCHAR(100)
    state           VARCHAR(100)
    postal_code     VARCHAR(20)
    country         CHAR(3)
    kyc_status      ENUM(pending,in_review,approved,rejected)
    kyc_approved_at TIMESTAMP
FK  kyc_approved_by UUID → users.id
         │
         │ 1:N
         ▼
ACCOUNTS
━━━━━━━━━━━━━━━━━━━━━
PK  id               UUID
    account_number   VARCHAR(20) UNIQUE
FK  customer_id      UUID → customers.id
    account_type     ENUM(savings,current,checking)
    status           ENUM(active,dormant,frozen,closed)
    balance          DECIMAL(20,4)
    available_balance DECIMAL(20,4)
    minimum_balance  DECIMAL(20,4)
    daily_withdrawal_limit DECIMAL(20,4)
    interest_rate    DECIMAL(5,4)
    currency         CHAR(3)
    opened_at        TIMESTAMP
    closed_at        TIMESTAMP
FK  opened_by        UUID → users.id
FK  closed_by        UUID → users.id
         │
         │ 1:N
         ▼
TRANSACTIONS
━━━━━━━━━━━━━━━━━━━━━
PK  id               UUID
    reference_number VARCHAR(30) UNIQUE
FK  account_id       UUID → accounts.id
FK  related_account_id UUID → accounts.id (nullable - for transfers)
    type             ENUM(deposit,withdrawal,transfer_in,transfer_out,fee,interest,reversal)
    status           ENUM(pending,completed,failed,reversed)
    amount           DECIMAL(20,4)
    balance_before   DECIMAL(20,4)
    balance_after    DECIMAL(20,4)
    currency         CHAR(3)
    description      VARCHAR(500)
    channel          VARCHAR(50)
FK  initiated_by     UUID → users.id
    ip_address       VARCHAR(45)
    completed_at     TIMESTAMP
    created_at       TIMESTAMP
    metadata         JSONB

LOANS (linked to customers + accounts)
━━━━━━━━━━━━━━━━━━━━━
PK  id               UUID
    loan_number      VARCHAR(20) UNIQUE
FK  customer_id      UUID → customers.id
FK  account_id       UUID → accounts.id (disbursement account)
    loan_type        ENUM(personal,home,auto,business,education)
    status           ENUM(draft,submitted,under_review,approved,rejected,disbursed,active,closed,defaulted)
    requested_amount DECIMAL(20,4)
    approved_amount  DECIMAL(20,4)
    outstanding_balance DECIMAL(20,4)
    interest_rate    DECIMAL(5,4)
    tenure_months    INT
    emi_amount       DECIMAL(20,4)
    purpose          VARCHAR(500)
FK  reviewed_by      UUID → users.id
    reviewed_at      TIMESTAMP
    disbursed_at     TIMESTAMP
    first_emi_date   DATE
    maturity_date    DATE
         │
         │ 1:N
         ▼
LOAN_REPAYMENTS
━━━━━━━━━━━━━━━━━━━━━
PK  id               UUID
FK  loan_id          UUID → loans.id
    installment_number INT
    emi_amount       DECIMAL(20,4)
    principal_component DECIMAL(20,4)
    interest_component  DECIMAL(20,4)
    paid_amount      DECIMAL(20,4)
    status           ENUM(pending,paid,overdue,partially_paid,waived)
    due_date         DATE
    paid_date        DATE
FK  transaction_id   UUID → transactions.id

AUDIT_LOGS
━━━━━━━━━━━━━━━━━━━━━
PK  id               UUID
FK  user_id          UUID → users.id (nullable)
    action           VARCHAR(100)
    resource_type    VARCHAR(100)
    resource_id      UUID
    old_values       JSONB
    new_values       JSONB
    ip_address       VARCHAR(45)
    severity         ENUM(low,medium,high,critical)
    description      TEXT
    created_at       TIMESTAMP

NOTIFICATIONS
━━━━━━━━━━━━━━━━━━━━━
PK  id               UUID
FK  user_id          UUID → users.id
    channel          ENUM(email,sms,in_app)
    type             ENUM(transaction_alert,loan_update,account_update,security_alert,kyc_update,general)
    title            VARCHAR(255)
    message          TEXT
    is_read          BOOLEAN
    status           ENUM(pending,sent,failed,delivered)
    sent_at          TIMESTAMP
    read_at          TIMESTAMP

REFRESH_TOKENS
━━━━━━━━━━━━━━━━━━━━━
PK  id               UUID
FK  user_id          UUID → users.id
    token_hash       VARCHAR(255) UNIQUE
    jti              VARCHAR(255) UNIQUE
    is_revoked       BOOLEAN
    expires_at       TIMESTAMP
    ip_address       VARCHAR(45)
    user_agent       VARCHAR(500)
```

---

## Module Dependencies

```
                    ┌──────────┐
                    │  Config  │◄─── All modules
                    └──────────┘

┌──────────┐   ┌──────────┐   ┌──────────────┐
│  Logger  │   │   DB     │   │    Redis     │
│ (Winston)│   │  (Knex)  │   │  (ioredis)   │
└────┬─────┘   └────┬─────┘   └──────┬───────┘
     │              │                │
     └──────────────┼────────────────┘
                    │
          ┌─────────▼──────────┐
          │    Middleware      │
          │  auth / logger /   │
          │  errorHandler      │
          └─────────┬──────────┘
                    │
     ┌──────────────┼──────────────────┐
     ▼              ▼                  ▼
┌─────────┐  ┌──────────┐  ┌──────────────────┐
│  Auth   │  │Customers │  │   Transactions   │
│ Routes  │  │  Routes  │  │     Routes       │
└─────────┘  └──────────┘  └──────────────────┘
                    │
          ┌─────────▼──────────┐
          │   Audit Service    │
          │  (writes to DB +   │
          │   audit log file)  │
          └────────────────────┘
```
