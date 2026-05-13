// ─────────────────────────────────────────────────────────────────────────────
// TransactionsPage.tsx
// ─────────────────────────────────────────────────────────────────────────────
import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { accountsApi, transactionsApi } from '../../services/apiClient';
import { useAuthStore } from '../../store/authStore';

export function TransactionsPage() {
  const { user } = useAuthStore();
  const [accounts, setAccounts] = useState<Record<string, unknown>[]>([]);
  const [selected, setSelected] = useState('');
  const [transactions, setTransactions] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(false);
  const [filterType, setFilterType] = useState('');

  useEffect(() => {
    accountsApi.list().then(r => {
      const accts = r.data.data;
      setAccounts(accts);
      if (accts.length > 0) setSelected(accts[0].id as string);
    });
  }, []);

  useEffect(() => {
    if (!selected) return;
    setLoading(true);
    transactionsApi.history(selected, { type: filterType || undefined })
      .then(r => setTransactions(r.data.data))
      .finally(() => setLoading(false));
  }, [selected, filterType]);

  const isCredit = (type: string) => ['deposit','transfer_in','interest'].includes(type);

  return (
    <div className="p-6" data-testid="transactions-page">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Transactions</h1>
        <div className="flex gap-2">
          {['admin','teller'].includes(user?.role||'') && (
            <Link to="/transactions/deposit" data-testid="nav-to-deposit"
              className="px-3 py-2 bg-green-600 text-white text-sm font-semibold rounded-lg hover:bg-green-700">Deposit</Link>
          )}
          <Link to="/transactions/withdraw" data-testid="nav-to-withdraw"
            className="px-3 py-2 bg-orange-600 text-white text-sm font-semibold rounded-lg hover:bg-orange-700">Withdraw</Link>
          <Link to="/transactions/transfer" data-testid="nav-to-transfer"
            className="px-3 py-2 bg-blue-600 text-white text-sm font-semibold rounded-lg hover:bg-blue-700">Transfer</Link>
        </div>
      </div>

      <div className="flex flex-wrap gap-3 mb-4">
        <select data-testid="account-select" value={selected}
          onChange={e => setSelected(e.target.value)}
          className="px-3 py-2 border border-gray-200 rounded-lg text-sm outline-none">
          {accounts.map((a) => (
            <option key={a.id as string} value={a.id as string}>{a.accountNumber as string}</option>
          ))}
        </select>
        <select data-testid="filter-type-select" value={filterType}
          onChange={e => setFilterType(e.target.value)}
          className="px-3 py-2 border border-gray-200 rounded-lg text-sm outline-none">
          <option value="">All Types</option>
          <option value="deposit">Deposit</option>
          <option value="withdrawal">Withdrawal</option>
          <option value="transfer_in">Transfer In</option>
          <option value="transfer_out">Transfer Out</option>
        </select>
      </div>

      <div className="card overflow-hidden">
        <table className="data-table" data-testid="transactions-table">
          <thead>
            <tr><th>Reference</th><th>Type</th><th>Amount</th><th>Balance After</th><th>Description</th><th>Date</th></tr>
          </thead>
          <tbody>
            {loading ? <tr><td colSpan={6} className="text-center py-8 text-gray-400">Loading...</td></tr>
            : transactions.length === 0
            ? <tr><td colSpan={6} className="text-center py-8 text-gray-400" data-testid="no-transactions">No transactions</td></tr>
            : transactions.map((t) => (
              <tr key={t.id as string} data-testid="transaction-row">
                <td className="font-mono text-xs" data-testid="txn-reference">{t.referenceNumber as string}</td>
                <td>
                  <span data-testid="txn-type"
                    className={`text-xs px-2 py-0.5 rounded-full font-medium ${isCredit(t.type as string) ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                    {(t.type as string).replace('_',' ')}
                  </span>
                </td>
                <td className={`font-semibold text-sm ${isCredit(t.type as string) ? 'text-green-700' : 'text-red-700'}`}>
                  {isCredit(t.type as string) ? '+' : '-'}${(t.amount as number).toLocaleString('en-US',{minimumFractionDigits:2})}
                </td>
                <td className="text-sm">${(t.balanceAfter as number).toLocaleString('en-US',{minimumFractionDigits:2})}</td>
                <td className="text-xs text-gray-500 max-w-40 truncate">{t.description as string}</td>
                <td className="text-xs text-gray-500">{new Date(t.createdAt as string).toLocaleDateString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default TransactionsPage;
