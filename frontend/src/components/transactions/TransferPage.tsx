import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { transactionsApi, accountsApi } from '../../services/apiClient';

export default function TransferPage() {
  const navigate = useNavigate();
  const [accounts, setAccounts] = useState<Record<string, unknown>[]>([]);
  const [fromId, setFromId] = useState('');
  const [toId, setToId] = useState('');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState<Record<string, unknown> | null>(null);

  useEffect(() => {
    accountsApi.list().then(r => {
      const active = r.data.data.filter((a: Record<string,unknown>) => a.status === 'active');
      setAccounts(active);
      if (active.length > 0) setFromId(active[0].id as string);
      if (active.length > 1) setToId(active[1].id as string);
    });
  }, []);

  const sameAccount = fromId && toId && fromId === toId;
  const fromAccount = accounts.find(a => a.id === fromId);
  const available = fromAccount ? (fromAccount.availableBalance as number) - (fromAccount.minimumBalance as number) : 0;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault(); setError('');
    if (sameAccount) { setError('Cannot transfer to the same account'); return; }
    const n = parseFloat(amount);
    if (!n || n <= 0) { setError('Invalid amount'); return; }
    if (n > available) { setError(`Insufficient funds. Available: $${available.toFixed(2)}`); return; }

    setLoading(true);
    try {
      const res = await transactionsApi.transfer({ fromAccountId: fromId, toAccountId: toId, amount: n, description: description || undefined });
      setSuccess(res.data.data);
    } catch (err: unknown) {
      const e = err as { response?: { data?: { error?: string } } };
      setError(e?.response?.data?.error || 'Transfer failed');
    } finally { setLoading(false); }
  }

  if (success) return (
    <div className="p-6 max-w-lg mx-auto" data-testid="transfer-success">
      <div className="card p-8 text-center" data-testid="transaction-success-alert">
        <div className="w-14 h-14 rounded-full bg-blue-100 flex items-center justify-center mx-auto mb-4">
          <svg className="w-7 h-7 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
          </svg>
        </div>
        <h2 className="text-xl font-bold text-gray-900 mb-2">Transfer Successful!</h2>
        <p className="text-sm text-gray-500 mb-6">
          Reference: <span className="font-mono font-semibold" data-testid="transfer-reference-number">{success.referenceNumber as string}</span>
        </p>
        <div className="bg-gray-50 rounded-lg p-4 text-left space-y-2 mb-6">
          <div className="flex justify-between text-sm">
            <span className="text-gray-500">From Account</span>
            <span className="font-mono text-xs">{(success.fromAccount as Record<string,unknown>)?.accountNumber as string}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-gray-500">To Account</span>
            <span className="font-mono text-xs">{(success.toAccount as Record<string,unknown>)?.accountNumber as string}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-gray-500">Amount</span>
            <span className="font-semibold">${(((success.fromAccount as Record<string,unknown>)?.debitAmount) as number)?.toFixed(2)}</span>
          </div>
        </div>
        <div className="flex gap-3 justify-center">
          <button onClick={() => setSuccess(null)} className="px-4 py-2 border rounded-lg text-sm hover:bg-gray-50">New Transfer</button>
          <button onClick={() => navigate('/accounts')} className="px-4 py-2 bg-[var(--color-navy)] text-white rounded-lg text-sm">View Accounts</button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="p-6 max-w-lg mx-auto" data-testid="transfer-page">
      <h1 className="text-2xl font-bold text-gray-900 mb-6">Transfer Money</h1>
      <div className="card p-6">
        {error && <div role="alert" data-testid="transaction-error" className="p-3 mb-5 rounded-lg bg-red-50 border border-red-200 text-red-800 text-sm">{error}</div>}
        {sameAccount && <div data-testid="same-account-error" className="p-3 mb-4 rounded-lg bg-yellow-50 border border-yellow-200 text-yellow-800 text-sm">Cannot transfer to the same account</div>}

        <form onSubmit={handleSubmit} data-testid="transfer-form">
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-1.5">From Account</label>
            <select data-testid="transfer-from-account" value={fromId} onChange={e => setFromId(e.target.value)}
              className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500/20">
              {accounts.map(a => <option key={a.id as string} value={a.id as string}>{a.accountNumber as string} — ${(a.availableBalance as number).toFixed(2)}</option>)}
            </select>
          </div>

          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-1.5">To Account</label>
            <select data-testid="transfer-to-account" value={toId} onChange={e => setToId(e.target.value)}
              className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500/20">
              {accounts.map(a => <option key={a.id as string} value={a.id as string}>{a.accountNumber as string}</option>)}
            </select>
          </div>

          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Amount (USD)</label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 text-sm">$</span>
              <input type="number" step="0.01" data-testid="transfer-amount-input" value={amount}
                onChange={e => setAmount(e.target.value)} placeholder="0.00"
                className="w-full pl-7 pr-3 py-2.5 border border-gray-300 rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500/20" />
            </div>
            {fromAccount && <p className="text-xs text-gray-500 mt-1">Max available: <strong>${available.toFixed(2)}</strong></p>}
          </div>

          <div className="mb-6">
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Description (optional)</label>
            <input type="text" data-testid="transfer-description-input" value={description}
              onChange={e => setDescription(e.target.value)} placeholder="Rent, bill payment, etc."
              className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500/20" />
          </div>

          <div className="flex gap-3">
            <button type="button" onClick={() => navigate(-1)} className="px-4 py-2.5 border border-gray-300 rounded-lg text-sm hover:bg-gray-50">Cancel</button>
            <button type="submit" disabled={loading || !fromId || !toId || !amount || !!sameAccount}
              data-testid="transfer-submit-button"
              className="flex-1 py-2.5 bg-blue-600 text-white text-sm font-semibold rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed">
              {loading ? 'Processing...' : 'Confirm Transfer'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
