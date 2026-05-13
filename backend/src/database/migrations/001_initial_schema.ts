import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  // ─── Users & Auth ─────────────────────────────────────────────
  await knex.schema.createTable('users', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.string('email', 255).notNullable().unique();
    t.string('password_hash', 255).notNullable();
    t.string('first_name', 100).notNullable();
    t.string('last_name', 100).notNullable();
    t.string('phone', 20).nullable();
    t.enum('role', ['admin', 'teller', 'customer', 'auditor']).notNullable().defaultTo('customer');
    t.enum('status', ['active', 'inactive', 'locked']).notNullable().defaultTo('active');
    t.integer('failed_login_attempts').notNullable().defaultTo(0);
    t.timestamp('locked_until').nullable();
    t.timestamp('last_login_at').nullable();
    t.timestamp('password_reset_at').nullable();
    t.string('password_reset_token', 255).nullable();
    t.timestamp('password_reset_expires').nullable();
    t.timestamps(true, true);
  });

  await knex.schema.createTable('refresh_tokens', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('user_id').notNullable().references('id').inTable('users').onDelete('CASCADE');
    t.string('token_hash', 255).notNullable().unique();
    t.string('jti', 255).notNullable().unique();
    t.boolean('is_revoked').notNullable().defaultTo(false);
    t.timestamp('expires_at').notNullable();
    t.string('ip_address', 45).nullable();
    t.string('user_agent', 500).nullable();
    t.timestamps(true, true);
  });

  // ─── Customers ────────────────────────────────────────────────
  await knex.schema.createTable('customers', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('user_id').notNullable().unique().references('id').inTable('users').onDelete('CASCADE');
    t.string('customer_number', 20).notNullable().unique();
    t.date('date_of_birth').nullable();
    t.string('national_id', 50).nullable().unique();
    t.string('address_line1', 255).nullable();
    t.string('address_line2', 255).nullable();
    t.string('city', 100).nullable();
    t.string('state', 100).nullable();
    t.string('postal_code', 20).nullable();
    t.string('country', 3).nullable().defaultTo('US');
    t.enum('kyc_status', ['pending', 'in_review', 'approved', 'rejected']).notNullable().defaultTo('pending');
    t.timestamp('kyc_approved_at').nullable();
    t.uuid('kyc_approved_by').nullable().references('id').inTable('users');
    t.text('kyc_notes').nullable();
    t.timestamps(true, true);
  });

  await knex.schema.createTable('kyc_documents', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('customer_id').notNullable().references('id').inTable('customers').onDelete('CASCADE');
    t.enum('document_type', ['passport', 'national_id', 'drivers_license', 'utility_bill', 'bank_statement']).notNullable();
    t.string('document_number', 100).nullable();
    t.string('file_path', 500).nullable();
    t.enum('status', ['pending', 'approved', 'rejected']).notNullable().defaultTo('pending');
    t.timestamp('expires_at').nullable();
    t.timestamps(true, true);
  });

  // ─── Bank Accounts ────────────────────────────────────────────
  await knex.schema.createTable('accounts', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.string('account_number', 20).notNullable().unique();
    t.uuid('customer_id').notNullable().references('id').inTable('customers').onDelete('RESTRICT');
    t.enum('account_type', ['savings', 'current', 'checking']).notNullable();
    t.enum('status', ['active', 'dormant', 'frozen', 'closed']).notNullable().defaultTo('active');
    t.decimal('balance', 20, 4).notNullable().defaultTo(0);
    t.decimal('available_balance', 20, 4).notNullable().defaultTo(0);
    t.decimal('minimum_balance', 20, 4).notNullable().defaultTo(0);
    t.decimal('daily_withdrawal_limit', 20, 4).notNullable().defaultTo(10000);
    t.decimal('interest_rate', 5, 4).notNullable().defaultTo(0);
    t.string('currency', 3).notNullable().defaultTo('USD');
    t.timestamp('opened_at').notNullable().defaultTo(knex.fn.now());
    t.timestamp('closed_at').nullable();
    t.uuid('opened_by').nullable().references('id').inTable('users');
    t.uuid('closed_by').nullable().references('id').inTable('users');
    t.text('closing_notes').nullable();
    t.timestamps(true, true);
  });

  // ─── Transactions ─────────────────────────────────────────────
  await knex.schema.createTable('transactions', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.string('reference_number', 30).notNullable().unique();
    t.uuid('account_id').notNullable().references('id').inTable('accounts').onDelete('RESTRICT');
    t.uuid('related_account_id').nullable().references('id').inTable('accounts');
    t.enum('type', ['deposit', 'withdrawal', 'transfer_in', 'transfer_out', 'fee', 'interest', 'reversal']).notNullable();
    t.enum('status', ['pending', 'completed', 'failed', 'reversed']).notNullable().defaultTo('pending');
    t.decimal('amount', 20, 4).notNullable();
    t.decimal('balance_before', 20, 4).notNullable();
    t.decimal('balance_after', 20, 4).notNullable();
    t.string('currency', 3).notNullable().defaultTo('USD');
    t.string('description', 500).nullable();
    t.string('channel', 50).notNullable().defaultTo('api');
    t.uuid('initiated_by').nullable().references('id').inTable('users');
    t.string('ip_address', 45).nullable();
    t.string('reference_note', 255).nullable();
    t.jsonb('metadata').nullable();
    t.timestamp('completed_at').nullable();
    t.timestamps(true, true);
  });

  await knex.schema.createTable('scheduled_transfers', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('from_account_id').notNullable().references('id').inTable('accounts');
    t.uuid('to_account_id').notNullable().references('id').inTable('accounts');
    t.decimal('amount', 20, 4).notNullable();
    t.string('currency', 3).notNullable().defaultTo('USD');
    t.string('description', 255).nullable();
    t.enum('frequency', ['once', 'daily', 'weekly', 'monthly']).notNullable().defaultTo('once');
    t.timestamp('next_run_at').notNullable();
    t.timestamp('ends_at').nullable();
    t.enum('status', ['active', 'paused', 'completed', 'cancelled']).notNullable().defaultTo('active');
    t.uuid('created_by').notNullable().references('id').inTable('users');
    t.timestamps(true, true);
  });

  // ─── Loans ────────────────────────────────────────────────────
  await knex.schema.createTable('loans', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.string('loan_number', 20).notNullable().unique();
    t.uuid('customer_id').notNullable().references('id').inTable('customers').onDelete('RESTRICT');
    t.uuid('account_id').nullable().references('id').inTable('accounts');
    t.enum('loan_type', ['personal', 'home', 'auto', 'business', 'education']).notNullable();
    t.enum('status', ['draft', 'submitted', 'under_review', 'approved', 'rejected', 'disbursed', 'active', 'closed', 'defaulted']).notNullable().defaultTo('draft');
    t.decimal('requested_amount', 20, 4).notNullable();
    t.decimal('approved_amount', 20, 4).nullable();
    t.decimal('disbursed_amount', 20, 4).nullable();
    t.decimal('outstanding_balance', 20, 4).nullable();
    t.decimal('interest_rate', 5, 4).notNullable();
    t.integer('tenure_months').notNullable();
    t.decimal('emi_amount', 20, 4).nullable();
    t.string('currency', 3).notNullable().defaultTo('USD');
    t.string('purpose', 500).nullable();
    t.uuid('reviewed_by').nullable().references('id').inTable('users');
    t.timestamp('reviewed_at').nullable();
    t.text('review_notes').nullable();
    t.timestamp('disbursed_at').nullable();
    t.date('first_emi_date').nullable();
    t.date('maturity_date').nullable();
    t.timestamps(true, true);
  });

  await knex.schema.createTable('loan_repayments', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('loan_id').notNullable().references('id').inTable('loans').onDelete('RESTRICT');
    t.integer('installment_number').notNullable();
    t.decimal('emi_amount', 20, 4).notNullable();
    t.decimal('principal_component', 20, 4).notNullable();
    t.decimal('interest_component', 20, 4).notNullable();
    t.decimal('paid_amount', 20, 4).nullable();
    t.enum('status', ['pending', 'paid', 'overdue', 'partially_paid', 'waived']).notNullable().defaultTo('pending');
    t.date('due_date').notNullable();
    t.date('paid_date').nullable();
    t.uuid('transaction_id').nullable().references('id').inTable('transactions');
    t.timestamps(true, true);
  });

  // ─── Notifications ────────────────────────────────────────────
  await knex.schema.createTable('notifications', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('user_id').notNullable().references('id').inTable('users').onDelete('CASCADE');
    t.enum('channel', ['email', 'sms', 'in_app']).notNullable();
    t.enum('type', ['transaction_alert', 'loan_update', 'account_update', 'security_alert', 'kyc_update', 'general']).notNullable();
    t.string('title', 255).notNullable();
    t.text('message').notNullable();
    t.boolean('is_read').notNullable().defaultTo(false);
    t.enum('status', ['pending', 'sent', 'failed', 'delivered']).notNullable().defaultTo('pending');
    t.jsonb('metadata').nullable();
    t.timestamp('sent_at').nullable();
    t.timestamp('read_at').nullable();
    t.timestamps(true, true);
  });

  // ─── Audit Logs ───────────────────────────────────────────────
  await knex.schema.createTable('audit_logs', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('user_id').nullable().references('id').inTable('users').onDelete('SET NULL');
    t.string('action', 100).notNullable();
    t.string('resource_type', 100).notNullable();
    t.uuid('resource_id').nullable();
    t.jsonb('old_values').nullable();
    t.jsonb('new_values').nullable();
    t.string('ip_address', 45).nullable();
    t.string('user_agent', 500).nullable();
    t.string('request_id', 100).nullable();
    t.enum('severity', ['low', 'medium', 'high', 'critical']).notNullable().defaultTo('low');
    t.text('description').nullable();
    t.timestamps(true, true);
  });

  await knex.schema.createTable('api_request_logs', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.string('request_id', 100).notNullable();
    t.uuid('user_id').nullable().references('id').inTable('users').onDelete('SET NULL');
    t.string('method', 10).notNullable();
    t.string('path', 500).notNullable();
    t.integer('status_code').notNullable();
    t.integer('response_time_ms').nullable();
    t.string('ip_address', 45).nullable();
    t.string('user_agent', 500).nullable();
    t.jsonb('request_body').nullable();
    t.jsonb('response_body').nullable();
    t.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
  });

  // ─── Indexes ──────────────────────────────────────────────────
  await knex.schema.table('transactions', (t) => {
    t.index(['account_id', 'created_at']);
    t.index(['reference_number']);
    t.index(['status']);
  });
  await knex.schema.table('accounts', (t) => {
    t.index(['customer_id']);
    t.index(['account_number']);
  });
  await knex.schema.table('audit_logs', (t) => {
    t.index(['user_id', 'created_at']);
    t.index(['resource_type', 'resource_id']);
  });
  await knex.schema.table('notifications', (t) => {
    t.index(['user_id', 'is_read']);
  });
}

export async function down(knex: Knex): Promise<void> {
  const tables = [
    'api_request_logs', 'audit_logs', 'notifications',
    'loan_repayments', 'loans', 'scheduled_transfers',
    'transactions', 'accounts', 'kyc_documents', 'customers',
    'refresh_tokens', 'users',
  ];
  for (const table of tables) {
    await knex.schema.dropTableIfExists(table);
  }
}
