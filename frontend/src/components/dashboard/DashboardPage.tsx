import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { accountsApi, transactionsApi, loansApi } from '../../services/apiClient';
import { useAuthStore } from '../../store/authStore';

interface KpiCard {
  label: string;
  value: string | number;
  change?: string;
  positive?: boolean;
  icon: string;
  color: string;
  testId: string;
  link: string;
}

export default function DashboardPage() {
  const { user } = useAuthStore();
  const [accounts, setAccounts] = useState<Record<string, unknown>[]>([]);
  const [loans, setLoans] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchData() {
      try {
        const [acctRes, loanRes] = await Promise.all([
          accountsApi.list(),
          loansApi.list(),
        ]);
        setAccounts(acctRes.data.data || []);
        setLoans(loanRes.data.data || []);
      } catch {
        // fail silently
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, []);

  const totalBalance = accounts.reduce((sum, a) => sum + (a.balance as number || 0), 0);
  const activeAccounts = accounts.filter((a) => a.status === 'active').length;
  const activeLoans = loans.filter((l) => l.status === 'active').length;
  const pendingLoans = loans.filter((l) => l.status === 'submitted').length;

  const kpis: KpiCard[] = [
    {
      label: 'Total Balance',
      value: `$${totalBalance.toLocaleString('en-US', { minimumFractionDigits: 2 })}`,
      icon: 'M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z',
      color: 'bg-blue-50 text-blue-600',
      testId: 'kpi-total-balance',
      link: '/accounts',
    },
    {
      label: 'Active Accounts',
      value: activeAccounts,
      icon: 'M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z',
      color: 'bg-green-50 text-green-600',
      testId: 'kpi-active-accounts',
      link: '/accounts',
    },
    {
      label: 'Active Loans',
      value: activeLoans,
      icon: 'M9 14l6-6m-5.5.5h.01m4.99 5h.01M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16l3.5-2 3.5 2 3.5-2 3.5 2z',
      color: 'bg-purple-50 text-purple-600',
      testId: 'kpi-active-loans',
      link: '/loans',
    },
    {
      label: 'Pending Reviews',
      value: pendingLoans,
      icon: 'M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z',
      color: 'bg-orange-50 text-orange-600',
      testId: 'kpi-pending-reviews',
      link: '/loans',
    },
  ];

  return (
    <div className="p-6" data-testid="dashboard-page">
      {/* Header */}
      <div className="mb-6" data-testid="dashboard-header">
        <h1 className="text-2xl font-bold text-gray-900">
          Good {getGreeting()}, {user?.firstName}
        </h1>
        <p className="text-gray-500 text-sm mt-0.5">
          {new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6" data-testid="kpi-grid">
        {kpis.map((kpi) => (
          <Link
            key={kpi.testId}
            to={kpi.link}
            data-testid={kpi.testId}
            className="card p-5 hover:shadow-md transition-shadow group"
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">{kpi.label}</p>
                {loading ? (
                  <div className="skeleton h-7 w-24 mt-2" />
                ) : (
                  <p className="text-2xl font-bold text-gray-900 mt-1" data-testid={`${kpi.testId}-value`}>
                    {kpi.value}
                  </p>
                )}
              </div>
              <div className={`p-2.5 rounded-lg ${kpi.color}`}>
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d={kpi.icon} />
                </svg>
              </div>
            </div>
          </Link>
        ))}
      </div>

      {/* Main content grid */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        {/* Accounts summary */}
        <div className="xl:col-span-2 card p-5" data-testid="accounts-summary">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-gray-900">Your Accounts</h2>
            <Link to="/accounts" className="text-sm text-blue-600 hover:text-blue-800" data-testid="view-all-accounts">
              View all →
            </Link>
          </div>
          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => <div key={i} className="skeleton h-16" />)}
            </div>
          ) : accounts.length === 0 ? (
            <div className="text-center py-8 text-gray-400" data-testid="no-accounts-message">
              <svg className="w-10 h-10 mx-auto mb-2 opacity-40" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
              </svg>
              <p className="text-sm">No accounts found</p>
            </div>
          ) : (
            <div className="space-y-2" data-testid="accounts-list">
              {accounts.slice(0, 5).map((account) => (
                <Link
                  key={account.id as string}
                  to={`/accounts/${account.id}`}
                  className="flex items-center justify-between p-3 rounded-lg hover:bg-gray-50 transition-colors border border-gray-100"
                  data-testid={`account-row-${account.id}`}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center text-xs font-bold uppercase">
                      {(account.accountType as string)?.[0]}
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-900" data-testid="account-number">
                        {account.accountNumber as string}
                      </p>
                      <p className="text-xs text-gray-500 capitalize">{account.accountType as string}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold text-gray-900" data-testid="account-balance">
                      ${(account.balance as number).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </p>
                    <span className={`text-xs px-1.5 py-0.5 rounded badge-${account.status}`}>
                      {account.status as string}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Quick actions */}
        <div className="card p-5" data-testid="quick-actions">
          <h2 className="font-semibold text-gray-900 mb-4">Quick Actions</h2>
          <div className="space-y-2">
            {quickActions(user?.role || 'customer').map((action) => (
              <Link
                key={action.label}
                to={action.path}
                data-testid={action.testId}
                className="flex items-center gap-3 p-3 rounded-lg border border-gray-100 hover:border-blue-200 hover:bg-blue-50 transition-all group"
              >
                <div className="w-8 h-8 rounded-lg bg-gray-100 group-hover:bg-blue-100 flex items-center justify-center transition-colors">
                  <svg className="w-4 h-4 text-gray-600 group-hover:text-blue-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={action.icon} />
                  </svg>
                </div>
                <span className="text-sm font-medium text-gray-700 group-hover:text-blue-700">{action.label}</span>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return 'morning';
  if (h < 17) return 'afternoon';
  return 'evening';
}

function quickActions(role: string) {
  const all = [
    { label: 'Make a Deposit', path: '/transactions/deposit', icon: 'M12 6v6m0 0v6m0-6h6m-6 0H6', testId: 'quick-deposit', roles: ['admin', 'teller'] },
    { label: 'Withdraw Funds', path: '/transactions/withdraw', icon: 'M15 12H9m12 0a9 9 0 11-18 0 9 9 0 0118 0z', testId: 'quick-withdraw', roles: ['admin', 'teller', 'customer'] },
    { label: 'Transfer Money', path: '/transactions/transfer', icon: 'M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4', testId: 'quick-transfer', roles: ['admin', 'teller', 'customer'] },
    { label: 'Apply for Loan', path: '/loans/apply', icon: 'M9 14l6-6m-5.5.5h.01m4.99 5h.01M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16l3.5-2 3.5 2 3.5-2 3.5 2z', testId: 'quick-loan', roles: ['admin', 'teller', 'customer'] },
    { label: 'Add Customer', path: '/customers/new', icon: 'M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z', testId: 'quick-customer', roles: ['admin', 'teller'] },
    { label: 'View Audit Logs', path: '/audit', icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2', testId: 'quick-audit', roles: ['admin', 'auditor'] },
  ];
  return all.filter((a) => a.roles.includes(role));
}
