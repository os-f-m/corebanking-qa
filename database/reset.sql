-- ─────────────────────────────────────────────────────────────────────────────
-- CoreBanking — Manual Database Reset Script
-- Run this to completely reset the schema for a fresh start.
-- WARNING: This deletes ALL data. Only use in development/test environments.
-- ─────────────────────────────────────────────────────────────────────────────

-- Drop all tables in reverse dependency order
DROP TABLE IF EXISTS api_request_logs CASCADE;
DROP TABLE IF EXISTS audit_logs CASCADE;
DROP TABLE IF EXISTS notifications CASCADE;
DROP TABLE IF EXISTS loan_repayments CASCADE;
DROP TABLE IF EXISTS loans CASCADE;
DROP TABLE IF EXISTS scheduled_transfers CASCADE;
DROP TABLE IF EXISTS transactions CASCADE;
DROP TABLE IF EXISTS accounts CASCADE;
DROP TABLE IF EXISTS kyc_documents CASCADE;
DROP TABLE IF EXISTS customers CASCADE;
DROP TABLE IF EXISTS refresh_tokens CASCADE;
DROP TABLE IF EXISTS users CASCADE;

-- Drop knex migration tracking
DROP TABLE IF EXISTS knex_migrations CASCADE;
DROP TABLE IF EXISTS knex_migrations_lock CASCADE;

-- Confirm
SELECT 'Database reset complete. Run migrations and seeds to restore.' AS status;
