import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { accountsApi, transactionsApi } from '../../services/apiClient';

interface Account {
  id: string; accountNumber: string; accountType: string; status: string;
  balance: number; availableBalance: number; minimumBalance: number;
  interestRate: number; currency: string; customerName: string;
  customerNumber: string; openedAt: string;
}
interface Transaction {
  id: string; referenceNumber: string; type: string; status: string;
  amount: number; balanceAfter: number; description: string; createdAt: string;
}

export default function AccountDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [account, setAccount] = useState<Account | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [txnLoading, setTxnLoading] = useState(true);
  const [filterType, setFilterType] = useState('');
  const [txnPage, setTxnPage] = useState(1);
  const [txnTotal, setTxnTotal] = useState(0);

  useEffect(() => {
    if (!id) return;
    accountsApi.get(id).then(r => setAccount(r.data.data)).finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    if (!id) return;
    setTxnLoading(true);
    transactionsApi.history(id, { page: txnPage, limit: 10, type: filterType || undefined })
      .then(r => { setTransactions(r.data.data); setTxnTotal(r.data.pagination.total); })
      .finally(() => setTxnLoading(false));
  }, [id, txnPage, filterType]);

  const txnColor = (type: string) => {
    if (['deposit','transfer_in'].includes(type)) return 'text-green-700';
    return 'text-red-700';
  };
  const txnSign = (type: string) => ['deposit','transfer_in'].includes(type) ? '+' : '-';

  if (loading) return <div className="p-6"><div className="card p-8 skeleton h-48" /></div>;
  if (!account) return <div className="p-6 text-center text-gray-500" data-testid="account-not-found">Account not found</div>;

  return (
    <div className="p-6 max-w-4xl" data-testid="account-detail-page">
      {/* Breadcrumb */}
      <nav className="text-sm text-gray-500 mb-4">
        <Link to="/accounts" className="hover:text-blue-600">Accounts</Link>
        <span className="mx-2">/</span>
        <span>{account.accountNumber}</span>
      </nav>

      {/* Account card */}
      <div className="card p-6 mb-6 bg-gradient-to-br from-[var(--color-navy)] to-[var(--color-navy-700)] text-white" data-testid="account-detail-card">
        <div className="flex items-start justify-between mb-4">
          <div>
            <p className="text-blue-200 text-xs uppercase tracking-wider">{account.accountType} Account</p>
            <p className="font-mono text-sm mt-1 text-blue-100">{account.accountNumber}</p>
          </div>
          <span className={`text-xs px-2 py-1 rounded-full font-medium ${account.status === 'active' ? 'bg-green-500/20 text-green-300' : 'bg-red-500/20 text-red-300'}`}>
            {account.status}
          </span>
        </div>
        <p className="text-3xl font-bold mb-1" data-testid="account-balance-value">
          ${account.balance.toLocaleString('en-US', {minimumFractionDigits: 2})}
        </p>
        <p className="text-blue-200 text-xs">Available: ${account.availableBalance.toLocaleString('en-US', {minimumFractionDigits: 2})}</p>

        <div className="grid grid-cols-3 gap-4 mt-6 pt-4 border-t border-white/10 text-xs">
          <div><p className="text-blue-200">Min Balance</p><p className="font-semibold mt-0.5">${account.minimumBalance.toFixed(2)}</p></div>
          <div><p className="text-blue-200">Interest Rate</p><p className="font-semibold mt-0.5">{(account.interestRate * 100).toFixed(2)}% p.a.</p></div>
          <div><p className="text-blue-200">Currency</p><p className="font-semibold mt-0.5">{account.currency}</p></div>
        </div>
      </div>

      {/* Quick actions */}
      <div className="flex flex-wrap gap-3 mb-6">
        {[
          { label: 'Deposit', path: '/transactions/deposit', testId: 'account-deposit-btn', color: 'bg-green-600 hover:bg-green-700' },
          { label: 'Withdraw', path: '/transactions/withdraw', testId: 'account-withdraw-btn', color: 'bg-orange-600 hover:bg-orange-700' },
          { label: 'Transfer', path: '/transactions/transfer', testId: 'account-transfer-btn', color: 'bg-blue-600 hover:bg-blue-700' },
        ].map(a => (
          <Link key={a.label} to={a.path} data-testid={a.testId}
            className={`px-4 py-2 text-white text-sm font-semibold rounded-lg transition-colors ${a.color}`}>
            {a.label}
          </Link>
        ))}
      </div>

      {/* Transaction history */}
      <div className="card overflow-hidden" data-testid="transaction-history">
        <div className="flex items-center justify-between p-4 border-b border-gray-100">
          <h2 className="font-semibold text-gray-900">Transaction History</h2>
          <select data-testid="filter-type-select" value={filterType}
            onChange={e => { setFilterType(e.target.value); setTxnPage(1); }}
            className="text-sm border border-gray-200 rounded-lg px-2 py-1.5 outline-none focus:ring-2 focus:ring-blue-500/20">
            <option value="">All Types</option>
            <option value="deposit">Deposit</option>
            <option value="withdrawal">Withdrawal</option>
            <option value="transfer_in">Transfer In</option>
            <option value="transfer_out">Transfer Out</option>
          </select>
        </div>
        <table className="data-table" data-testid="transactions-table">
          <thead>
            <tr><th>Reference</th><th>Type</th><th>Description</th><th>Amount</th><th>Balance After</th><th>Date</th></tr>
          </thead>
          <tbody>
            {txnLoading ? Array.from({length:5}).map((_,i) => (
              <tr key={i}>{Array.from({length:6}).map((_,j) => <td key={j}><div className="skeleton h-4" /></td>)}</tr>
            )) : transactions.length === 0 ? (
              <tr><td colSpan={6} className="text-center py-8 text-gray-400">No transactions found</td></tr>
            ) : transactions.map(t => (
              <tr key={t.id} data-testid="transaction-row">
                <td className="font-mono text-xs" data-testid="txn-reference">{t.referenceNumber}</td>
                <td><span data-testid="txn-type" className="text-xs capitalize">{t.type.replace('_',' ')}</span></td>
                <td className="text-gray-500 text-xs max-w-48 truncate">{t.description}</td>
                <td className={`font-semibold text-sm ${txnColor(t.type)}`}>
                  {txnSign(t.type)}${t.amount.toLocaleString('en-US', {minimumFractionDigits:2})}
                </td>
                <td className="text-sm">${t.balanceAfter.toLocaleString('en-US', {minimumFractionDigits:2})}</td>
                <td className="text-xs text-gray-500">{new Date(t.createdAt).toLocaleDateString()}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {txnTotal > 10 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100" data-testid="pagination">
            <p className="text-xs text-gray-500">Page {txnPage} of {Math.ceil(txnTotal/10)}</p>
            <div className="flex gap-2">
              <button disabled={txnPage===1} onClick={() => setTxnPage(p=>p-1)}
                data-testid="pagination-prev"
                className="px-3 py-1 text-xs border rounded disabled:opacity-40 hover:bg-gray-50">Prev</button>
              <button disabled={txnPage*10>=txnTotal} onClick={() => setTxnPage(p=>p+1)}
                data-testid="pagination-next"
                className="px-3 py-1 text-xs border rounded disabled:opacity-40 hover:bg-gray-50">Next</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
