// ─── AccountsPage.tsx ─────────────────────────────────────────────────────
import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { accountsApi } from '../../services/apiClient';
import { useAuthStore } from '../../store/authStore';

interface Account {
  id: string; accountNumber: string; accountType: string;
  status: string; balance: number; currency: string;
  customerName: string; customerNumber: string;
}

export function AccountsPage() {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    accountsApi.list().then((r) => setAccounts(r.data.data)).catch(() => {}).finally(() => setLoading(false));
  }, []);

  const typeIcon = (t: string) => ({ savings: '💰', current: '💳', checking: '🏦' }[t] || '💳');

  return (
    <div className="p-6" data-testid="accounts-page">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Accounts</h1>
        {['admin','teller'].includes(user?.role || '') && (
          <button
            data-testid="open-account-button"
            onClick={() => navigate('/accounts/new')}
            className="flex items-center gap-2 px-4 py-2 bg-[var(--color-navy)] text-white text-sm font-semibold rounded-lg hover:bg-[var(--color-navy-800)]"
          >
            + Open Account
          </button>
        )}
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4" data-testid="accounts-grid">
        {loading ? Array.from({length:3}).map((_,i) => <div key={i} className="card p-5 skeleton h-36" />) :
         accounts.map(a => (
          <Link key={a.id} to={`/accounts/${a.id}`} data-testid={`account-row-${a.id}`}
            className="card p-5 hover:shadow-md transition-shadow group">
            <div className="flex items-start justify-between mb-3">
              <span className="text-2xl">{typeIcon(a.accountType)}</span>
              <span className={`badge-${a.status} text-xs px-2 py-0.5 rounded-full font-medium`}>{a.status}</span>
            </div>
            <p className="font-mono text-xs text-gray-500 mb-1" data-testid="account-number">{a.accountNumber}</p>
            <p className="text-xl font-bold text-gray-900 mb-1" data-testid="account-balance">
              ${a.balance.toLocaleString('en-US', {minimumFractionDigits:2})}
            </p>
            <p className="text-xs text-gray-500 capitalize">{a.accountType} · {a.currency}</p>
            {a.customerName && <p className="text-xs text-blue-600 mt-2">{a.customerName}</p>}
          </Link>
        ))}
      </div>
    </div>
  );
}

export default AccountsPage;
