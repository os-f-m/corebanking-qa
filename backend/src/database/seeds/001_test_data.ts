import { Knex } from 'knex';
import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';

// ─── Deterministic UUIDs for test predictability ──────────────────────────
// These IDs are STABLE — they are the same every run.
// Test scripts can reference them by constant.
export const SEED_IDS = {
  users: {
    admin: '00000000-0000-0000-0000-000000000001',
    teller: '00000000-0000-0000-0000-000000000002',
    auditor: '00000000-0000-0000-0000-000000000003',
    customer1: '00000000-0000-0000-0000-000000000004',
    customer2: '00000000-0000-0000-0000-000000000005',
    customer3: '00000000-0000-0000-0000-000000000006',
  },
  customers: {
    customer1: '10000000-0000-0000-0000-000000000001',
    customer2: '10000000-0000-0000-0000-000000000002',
    customer3: '10000000-0000-0000-0000-000000000003',
  },
  accounts: {
    savingsAlice: '20000000-0000-0000-0000-000000000001',
    currentAlice: '20000000-0000-0000-0000-000000000002',
    savingsBob: '20000000-0000-0000-0000-000000000003',
    savingsCarol: '20000000-0000-0000-0000-000000000004',
  },
  loans: {
    loan1: '30000000-0000-0000-0000-000000000001',
  },
};

export async function seed(knex: Knex): Promise<void> {
  // Clear tables in correct order
  await knex('loan_repayments').del();
  await knex('loans').del();
  await knex('transactions').del();
  await knex('accounts').del();
  await knex('kyc_documents').del();
  await knex('customers').del();
  await knex('refresh_tokens').del();
  await knex('notifications').del();
  await knex('audit_logs').del();
  await knex('api_request_logs').del();
  await knex('users').del();

  const BCRYPT_ROUNDS = 10; // Lower rounds for test speed
  const now = new Date();

  // ─── Users ────────────────────────────────────────────────────
  await knex('users').insert([
    {
      id: SEED_IDS.users.admin,
      email: 'admin@corebank.test',
      password_hash: await bcrypt.hash('Admin@1234', BCRYPT_ROUNDS),
      first_name: 'System',
      last_name: 'Administrator',
      phone: '+1-555-000-0001',
      role: 'admin',
      status: 'active',
      last_login_at: now,
    },
    {
      id: SEED_IDS.users.teller,
      email: 'teller@corebank.test',
      password_hash: await bcrypt.hash('Teller@1234', BCRYPT_ROUNDS),
      first_name: 'Jane',
      last_name: 'Teller',
      phone: '+1-555-000-0002',
      role: 'teller',
      status: 'active',
    },
    {
      id: SEED_IDS.users.auditor,
      email: 'auditor@corebank.test',
      password_hash: await bcrypt.hash('Auditor@1234', BCRYPT_ROUNDS),
      first_name: 'Mark',
      last_name: 'Auditor',
      phone: '+1-555-000-0003',
      role: 'auditor',
      status: 'active',
    },
    {
      id: SEED_IDS.users.customer1,
      email: 'alice@corebank.test',
      password_hash: await bcrypt.hash('Alice@1234', BCRYPT_ROUNDS),
      first_name: 'Alice',
      last_name: 'Johnson',
      phone: '+1-555-100-0001',
      role: 'customer',
      status: 'active',
    },
    {
      id: SEED_IDS.users.customer2,
      email: 'bob@corebank.test',
      password_hash: await bcrypt.hash('Bob@1234', BCRYPT_ROUNDS),
      first_name: 'Bob',
      last_name: 'Williams',
      phone: '+1-555-100-0002',
      role: 'customer',
      status: 'active',
    },
    {
      id: SEED_IDS.users.customer3,
      email: 'carol@corebank.test',
      password_hash: await bcrypt.hash('Carol@1234', BCRYPT_ROUNDS),
      first_name: 'Carol',
      last_name: 'Davis',
      phone: '+1-555-100-0003',
      role: 'customer',
      status: 'inactive', // Deliberately inactive for negative tests
    },
  ]);

  // ─── Customers ────────────────────────────────────────────────
  await knex('customers').insert([
    {
      id: SEED_IDS.customers.customer1,
      user_id: SEED_IDS.users.customer1,
      customer_number: 'CUST-000001',
      date_of_birth: '1985-03-15',
      national_id: 'NID-001-ALICE',
      address_line1: '123 Main Street',
      city: 'Springfield',
      state: 'IL',
      postal_code: '62701',
      country: 'US',
      kyc_status: 'approved',
      kyc_approved_at: now,
      kyc_approved_by: SEED_IDS.users.admin,
    },
    {
      id: SEED_IDS.customers.customer2,
      user_id: SEED_IDS.users.customer2,
      customer_number: 'CUST-000002',
      date_of_birth: '1990-07-22',
      national_id: 'NID-002-BOB',
      address_line1: '456 Oak Avenue',
      city: 'Shelbyville',
      state: 'IL',
      postal_code: '62565',
      country: 'US',
      kyc_status: 'approved',
      kyc_approved_at: now,
      kyc_approved_by: SEED_IDS.users.admin,
    },
    {
      id: SEED_IDS.customers.customer3,
      user_id: SEED_IDS.users.customer3,
      customer_number: 'CUST-000003',
      date_of_birth: '1978-11-01',
      national_id: 'NID-003-CAROL',
      address_line1: '789 Pine Road',
      city: 'Capital City',
      state: 'IL',
      postal_code: '62701',
      country: 'US',
      kyc_status: 'pending', // Deliberately pending for negative tests
    },
  ]);

  // ─── Accounts ─────────────────────────────────────────────────
  await knex('accounts').insert([
    {
      id: SEED_IDS.accounts.savingsAlice,
      account_number: 'ACC-1000000001',
      customer_id: SEED_IDS.customers.customer1,
      account_type: 'savings',
      status: 'active',
      balance: 15000.00,
      available_balance: 15000.00,
      minimum_balance: 500.00,
      interest_rate: 0.0350,
      opened_by: SEED_IDS.users.admin,
    },
    {
      id: SEED_IDS.accounts.currentAlice,
      account_number: 'ACC-1000000002',
      customer_id: SEED_IDS.customers.customer1,
      account_type: 'current',
      status: 'active',
      balance: 5000.00,
      available_balance: 5000.00,
      minimum_balance: 0,
      interest_rate: 0,
      opened_by: SEED_IDS.users.admin,
    },
    {
      id: SEED_IDS.accounts.savingsBob,
      account_number: 'ACC-1000000003',
      customer_id: SEED_IDS.customers.customer2,
      account_type: 'savings',
      status: 'active',
      balance: 8500.00,
      available_balance: 8500.00,
      minimum_balance: 500.00,
      interest_rate: 0.0350,
      opened_by: SEED_IDS.users.admin,
    },
    {
      id: SEED_IDS.accounts.savingsCarol,
      account_number: 'ACC-1000000004',
      customer_id: SEED_IDS.customers.customer3,
      account_type: 'savings',
      status: 'frozen', // Deliberately frozen for negative tests
      balance: 200.00,
      available_balance: 0,
      minimum_balance: 500.00,
      interest_rate: 0.0350,
      opened_by: SEED_IDS.users.admin,
    },
  ]);

  // ─── Sample Transactions ──────────────────────────────────────
  const txns = [
    {
      id: uuidv4(),
      reference_number: 'TXN-20240101-000001',
      account_id: SEED_IDS.accounts.savingsAlice,
      type: 'deposit',
      status: 'completed',
      amount: 10000.00,
      balance_before: 5000.00,
      balance_after: 15000.00,
      description: 'Initial deposit',
      channel: 'branch',
      initiated_by: SEED_IDS.users.teller,
      completed_at: new Date('2024-01-01T10:00:00Z'),
      created_at: new Date('2024-01-01T10:00:00Z'),
      updated_at: new Date('2024-01-01T10:00:00Z'),
    },
    {
      id: uuidv4(),
      reference_number: 'TXN-20240115-000002',
      account_id: SEED_IDS.accounts.savingsBob,
      type: 'deposit',
      status: 'completed',
      amount: 8500.00,
      balance_before: 0,
      balance_after: 8500.00,
      description: 'Opening deposit',
      channel: 'branch',
      initiated_by: SEED_IDS.users.teller,
      completed_at: new Date('2024-01-15T11:00:00Z'),
      created_at: new Date('2024-01-15T11:00:00Z'),
      updated_at: new Date('2024-01-15T11:00:00Z'),
    },
  ];
  await knex('transactions').insert(txns);

  // ─── Sample Loan ──────────────────────────────────────────────
  await knex('loans').insert([
    {
      id: SEED_IDS.loans.loan1,
      loan_number: 'LOAN-2024-000001',
      customer_id: SEED_IDS.customers.customer1,
      account_id: SEED_IDS.accounts.savingsAlice,
      loan_type: 'personal',
      status: 'active',
      requested_amount: 10000.00,
      approved_amount: 10000.00,
      disbursed_amount: 10000.00,
      outstanding_balance: 8500.00,
      interest_rate: 0.0850,
      tenure_months: 24,
      emi_amount: 453.72,
      purpose: 'Home renovation',
      reviewed_by: SEED_IDS.users.admin,
      reviewed_at: new Date('2024-01-10'),
      disbursed_at: new Date('2024-01-12'),
      first_emi_date: new Date('2024-02-12'),
      maturity_date: new Date('2026-01-12'),
    },
  ]);

  // ─── Notifications ────────────────────────────────────────────
  await knex('notifications').insert([
    {
      id: uuidv4(),
      user_id: SEED_IDS.users.customer1,
      channel: 'in_app',
      type: 'transaction_alert',
      title: 'Deposit Successful',
      message: 'A deposit of $10,000.00 has been credited to your savings account ending 0001.',
      is_read: false,
      status: 'delivered',
      sent_at: new Date('2024-01-01T10:00:00Z'),
    },
    {
      id: uuidv4(),
      user_id: SEED_IDS.users.customer1,
      channel: 'in_app',
      type: 'loan_update',
      title: 'Loan Approved & Disbursed',
      message: 'Your personal loan of $10,000.00 has been approved and disbursed.',
      is_read: true,
      status: 'delivered',
      sent_at: new Date('2024-01-12T09:00:00Z'),
      read_at: new Date('2024-01-12T09:30:00Z'),
    },
  ]);
}
