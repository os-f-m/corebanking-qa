import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { transactionsApi, accountsApi } from '../../services/apiClient';

interface Account {
  id: string;
  accountNumber: string;
  accountType: string;
  balance: number;
  status: string;
  customerName: string;
}

export default function DepositPage() {
  const navigate = useNavigate();
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [selectedAccountId, setSelectedAccountId] = useState('');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [channel, setChannel] = useState('branch');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [amountError, setAmountError] = useState('');
  const [success, setSuccess] = useState<Record<string, unknown> | null>(null);

  useEffect(() => {
    accountsApi.list().then((res) => {
      setAccounts(res.data.data.filter((a: Account) => a.status === 'active'));
    });
  }, []);

  function validateAmount(val: string): string {
    const num = parseFloat(val);
    if (!val) return 'Amount is required';
    if (isNaN(num) || num <= 0) return 'Amount must be greater than 0';
    if (num > 1_000_000) return 'Amount exceeds limit of $1,000,000';
    return '';
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const amtErr = validateAmount(amount);
    setAmountError(amtErr);
    if (amtErr || !selectedAccountId) return;

    setLoading(true);
    try {
      const res = await transactionsApi.deposit({
        accountId: selectedAccountId,
        amount: parseFloat(amount),
        description: description || undefined,
        channel,
      });
      setSuccess(res.data.data);
    } catch (err: unknown) {
      const e = err as { response?: { data?: { error?: string } } };
      setError(e?.response?.data?.error || 'Deposit failed. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  if (success) {
    return (
      <div className="p-6 max-w-lg mx-auto" data-testid="deposit-success">
        <div className="card p-8 text-center" data-testid="transaction-success-alert">
          <div className="w-14 h-14 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-4">
            <svg className="w-7 h-7 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h2 className="text-xl font-bold text-gray-900 mb-1">Deposit Successful!</h2>
          <p className="text-gray-500 text-sm mb-6">
            ${parseFloat(success.amount as string).toFixed(2)} has been credited to the account
          </p>
          <div className="bg-gray-50 rounded-lg p-4 text-left space-y-2 mb-6">
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Reference #</span>
              <span className="font-mono font-medium" data-testid="txn-reference-number">{success.referenceNumber as string}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Amount</span>
              <span className="font-semibold text-green-700">${parseFloat(success.amount as string).toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Balance After</span>
              <span data-testid="account-balance-after">${parseFloat(success.balanceAfter as string).toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Status</span>
              <span className="badge-completed px-2 py-0.5 rounded text-xs">{success.status as string}</span>
            </div>
          </div>
          <div className="flex gap-3 justify-center">
            <button onClick={() => setSuccess(null)} className="px-4 py-2 border rounded-lg text-sm hover:bg-gray-50">
              New Deposit
            </button>
            <button onClick={() => navigate('/accounts')} className="px-4 py-2 bg-[var(--color-navy)] text-white rounded-lg text-sm hover:bg-[var(--color-navy-800)]">
              View Accounts
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-lg mx-auto" data-testid="deposit-page">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Make a Deposit</h1>
        <p className="text-sm text-gray-500 mt-0.5">Credit funds to a customer account</p>
      </div>

      <div className="card p-6">
        {error && (
          <div role="alert" data-testid="transaction-error" className="flex gap-3 p-3 mb-5 rounded-lg bg-red-50 border border-red-200 text-red-800 text-sm">
            <svg className="w-4 h-4 mt-0.5 shrink-0" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
            </svg>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} data-testid="deposit-form">
          {/* Account Select */}
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Account</label>
            <select
              data-testid="deposit-account-select"
              value={selectedAccountId}
              onChange={(e) => setSelectedAccountId(e.target.value)}
              required
              className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
            >
              <option value="">Select account...</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.accountNumber} — {a.customerName} ({a.accountType}) — ${a.balance.toFixed(2)}
                </option>
              ))}
            </select>
          </div>

          {/* Amount */}
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Amount (USD)</label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 text-sm">$</span>
              <input
                type="number"
                step="0.01"
                min="0.01"
                max="1000000"
                data-testid="deposit-amount-input"
                value={amount}
                onChange={(e) => { setAmount(e.target.value); setAmountError(''); }}
                onBlur={() => setAmountError(validateAmount(amount))}
                placeholder="0.00"
                className={`w-full pl-7 pr-3 py-2.5 border rounded-lg text-sm focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none ${amountError ? 'border-red-400' : 'border-gray-300'}`}
              />
            </div>
            {amountError && <p className="text-red-600 text-xs mt-1" data-testid="amount-error">{amountError}</p>}
          </div>

          {/* Channel */}
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Channel</label>
            <select
              data-testid="deposit-channel-select"
              value={channel}
              onChange={(e) => setChannel(e.target.value)}
              className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500/20 outline-none"
            >
              <option value="branch">Branch</option>
              <option value="atm">ATM</option>
              <option value="online">Online</option>
              <option value="mobile">Mobile</option>
            </select>
          </div>

          {/* Description */}
          <div className="mb-6">
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Description (optional)</label>
            <input
              type="text"
              data-testid="deposit-description-input"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Cash deposit, salary credit, etc."
              maxLength={255}
              className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
            />
          </div>

          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="px-4 py-2.5 border border-gray-300 rounded-lg text-sm font-medium hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || !selectedAccountId || !amount}
              data-testid="deposit-submit-button"
              className="flex-1 py-2.5 bg-[var(--color-navy)] text-white text-sm font-semibold rounded-lg hover:bg-[var(--color-navy-800)] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  Processing...
                </span>
              ) : 'Confirm Deposit'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
