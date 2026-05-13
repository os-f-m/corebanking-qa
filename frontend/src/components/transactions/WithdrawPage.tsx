import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { transactionsApi, accountsApi } from '../../services/apiClient';

// ─────────────────────────────────────────────────────────────────────────────
// WithdrawPage
// ─────────────────────────────────────────────────────────────────────────────
export function WithdrawPage() {
  const navigate = useNavigate();
  const [accounts, setAccounts] = useState<Record<string, unknown>[]>([]);
  const [accountId, setAccountId] = useState('');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [amountError, setAmountError] = useState('');
  const [success, setSuccess] = useState<Record<string, unknown> | null>(null);

  useEffect(() => {
    accountsApi.list().then(r => {
      const active = r.data.data.filter((a: Record<string,unknown>) => a.status === 'active');
      setAccounts(active);
      if (active.length > 0) setAccountId(active[0].id as string);
    });
  }, []);

  const selectedAccount = accounts.find(a => a.id === accountId);
  const available = selectedAccount ? (selectedAccount.availableBalance as number) - (selectedAccount.minimumBalance as number) : 0;

  function validateAmount(v: string) {
    const n = parseFloat(v);
    if (!v) return 'Amount is required';
    if (isNaN(n) || n <= 0) return 'Amount must be greater than 0';
    if (n > available) return `Exceeds available balance of $${available.toFixed(2)}`;
    return '';
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault(); setError('');
    const err = validateAmount(amount); setAmountError(err);
    if (err) return;
    setLoading(true);
    try {
      const res = await transactionsApi.withdraw({ accountId, amount: parseFloat(amount), description: description || undefined });
      setSuccess(res.data.data);
    } catch (err: unknown) {
      const e = err as { response?: { data?: { error?: string } } };
      setError(e?.response?.data?.error || 'Withdrawal failed');
    } finally { setLoading(false); }
  }

  if (success) return (
    <div className="p-6 max-w-lg mx-auto" data-testid="withdraw-success">
      <div className="card p-8 text-center" data-testid="transaction-success-alert">
        <div className="w-14 h-14 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-4">
          <svg className="w-7 h-7 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <h2 className="text-xl font-bold text-gray-900 mb-2">Withdrawal Successful!</h2>
        <p className="text-gray-500 text-sm mb-6">${parseFloat(success.amount as string).toFixed(2)} withdrawn</p>
        <div className="bg-gray-50 rounded-lg p-4 text-left space-y-2 mb-6">
          <div className="flex justify-between text-sm">
            <span className="text-gray-500">Reference</span>
            <span className="font-mono font-medium" data-testid="txn-reference-number">{success.referenceNumber as string}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-gray-500">Balance After</span>
            <span data-testid="account-balance-after">${parseFloat(success.balanceAfter as string).toFixed(2)}</span>
          </div>
        </div>
        <div className="flex gap-3 justify-center">
          <button onClick={() => setSuccess(null)} className="px-4 py-2 border rounded-lg text-sm hover:bg-gray-50">New Withdrawal</button>
          <button onClick={() => navigate('/accounts')} className="px-4 py-2 bg-[var(--color-navy)] text-white rounded-lg text-sm">View Accounts</button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="p-6 max-w-lg mx-auto" data-testid="withdraw-page">
      <h1 className="text-2xl font-bold text-gray-900 mb-6">Withdraw Funds</h1>
      <div className="card p-6">
        {error && <div role="alert" data-testid="transaction-error" className="flex gap-2 p-3 mb-5 rounded-lg bg-red-50 border border-red-200 text-red-800 text-sm">{error}</div>}

        <form onSubmit={handleSubmit} data-testid="withdraw-form">
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Account</label>
            <select data-testid="withdraw-account-select" value={accountId}
              onChange={e => setAccountId(e.target.value)}
              className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500/20">
              {accounts.map(a => (
                <option key={a.id as string} value={a.id as string}>
                  {a.accountNumber as string} — ${(a.availableBalance as number).toFixed(2)} available
                </option>
              ))}
            </select>
            {selectedAccount && (
              <p className="text-xs text-gray-500 mt-1" data-testid="available-balance">
                Available for withdrawal: <strong>${available.toFixed(2)}</strong>
              </p>
            )}
          </div>

          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Amount (USD)</label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 text-sm">$</span>
              <input type="number" step="0.01" data-testid="withdraw-amount-input" value={amount}
                onChange={e => { setAmount(e.target.value); setAmountError(''); }}
                onBlur={() => setAmountError(validateAmount(amount))}
                placeholder="0.00"
                className={`w-full pl-7 pr-3 py-2.5 border rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500/20 ${amountError ? 'border-red-400' : 'border-gray-300'}`} />
            </div>
            {amountError && <p className="text-red-600 text-xs mt-1" data-testid="amount-error">{amountError}</p>}
          </div>

          <div className="mb-6">
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Description (optional)</label>
            <input type="text" data-testid="withdraw-description-input" value={description}
              onChange={e => setDescription(e.target.value)} placeholder="Reason for withdrawal"
              className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500/20" />
          </div>

          <div className="flex gap-3">
            <button type="button" onClick={() => navigate(-1)} className="px-4 py-2.5 border border-gray-300 rounded-lg text-sm font-medium hover:bg-gray-50">Cancel</button>
            <button type="submit" disabled={loading || !accountId || !amount} data-testid="withdraw-submit-button"
              className="flex-1 py-2.5 bg-orange-600 text-white text-sm font-semibold rounded-lg hover:bg-orange-700 disabled:opacity-50 disabled:cursor-not-allowed">
              {loading ? 'Processing...' : 'Confirm Withdrawal'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default WithdrawPage;
