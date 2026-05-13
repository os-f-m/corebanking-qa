// ─────────────────────────────────────────────────────────────────────────────
// LoansPage.tsx
// ─────────────────────────────────────────────────────────────────────────────
import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { loansApi } from '../../services/apiClient';

export function LoansPage() {
  const [loans, setLoans] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { loansApi.list().then(r => setLoans(r.data.data)).finally(() => setLoading(false)); }, []);

  const statusColor = (s: string) => ({ active:'bg-green-100 text-green-800', submitted:'bg-yellow-100 text-yellow-800', approved:'bg-blue-100 text-blue-800', rejected:'bg-red-100 text-red-800', closed:'bg-gray-100 text-gray-600' }[s] || 'bg-gray-100 text-gray-600');

  return (
    <div className="p-6" data-testid="loans-page">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Loans</h1>
        <div className="flex gap-2">
          <Link to="/loans/apply" data-testid="apply-loan-button"
            className="px-4 py-2 bg-[var(--color-navy)] text-white text-sm font-semibold rounded-lg hover:bg-[var(--color-navy-800)]">
            Apply for Loan
          </Link>
        </div>
      </div>
      <div className="card overflow-hidden">
        <table className="data-table" data-testid="loans-table">
          <thead><tr><th>Loan #</th><th>Type</th><th>Status</th><th>Amount</th><th>EMI</th><th>Tenure</th><th>Applied</th><th></th></tr></thead>
          <tbody>
            {loading ? <tr><td colSpan={8} className="text-center py-8 text-gray-400">Loading...</td></tr>
            : loans.length === 0 ? <tr><td colSpan={8} className="text-center py-8 text-gray-400" data-testid="no-loans">No loans found</td></tr>
            : loans.map(l => (
              <tr key={l.id as string} data-testid={`loan-row-${l.id}`}>
                <td className="font-mono text-xs">{l.loanNumber as string}</td>
                <td className="capitalize">{l.loanType as string}</td>
                <td><span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusColor(l.status as string)}`}>{l.status as string}</span></td>
                <td className="font-semibold">${(l.requestedAmount as number).toLocaleString('en-US',{minimumFractionDigits:2})}</td>
                <td>{l.emiAmount ? `$${(l.emiAmount as number).toFixed(2)}/mo` : '—'}</td>
                <td>{l.tenureMonths as number} months</td>
                <td className="text-xs text-gray-500">{new Date(l.createdAt as string).toLocaleDateString()}</td>
                <td><Link to={`/loans/${l.id}`} className="text-blue-600 hover:text-blue-800 text-xs font-medium">View →</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// LoanDetailPage.tsx
// ─────────────────────────────────────────────────────────────────────────────
import { useParams } from 'react-router-dom';

export function LoanDetailPage() {
  const { id } = useParams<{id:string}>();
  const [loan, setLoan] = useState<Record<string,unknown>|null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => { if(id) loansApi.get(id).then(r => setLoan(r.data.data)).finally(() => setLoading(false)); }, [id]);

  if (loading) return <div className="p-6"><div className="skeleton h-48 card" /></div>;
  if (!loan) return <div className="p-6 text-center text-gray-500" data-testid="loan-not-found">Loan not found</div>;

  return (
    <div className="p-6 max-w-3xl" data-testid="loan-detail-page">
      <nav className="text-sm text-gray-500 mb-4"><Link to="/loans" className="hover:text-blue-600">Loans</Link> / {loan.loanNumber as string}</nav>
      <div className="card p-6 mb-6">
        <div className="flex items-start justify-between mb-4">
          <div><h1 className="text-xl font-bold text-gray-900">{loan.loanNumber as string}</h1><p className="text-sm text-gray-500 capitalize">{loan.loanType as string} Loan</p></div>
          <span className="text-xs px-2 py-1 bg-green-100 text-green-800 rounded-full font-medium">{loan.status as string}</span>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label:'Amount', value:`$${(loan.approvedAmount || loan.requestedAmount as number).toLocaleString('en-US',{minimumFractionDigits:2})}` },
            { label:'Monthly EMI', value: loan.emiAmount ? `$${(loan.emiAmount as number).toFixed(2)}` : 'TBD' },
            { label:'Interest Rate', value:`${((loan.interestRate as number)*100).toFixed(2)}% p.a.` },
            { label:'Tenure', value:`${loan.tenureMonths} months` },
          ].map(f => (
            <div key={f.label} className="bg-gray-50 rounded-lg p-3">
              <p className="text-xs text-gray-500">{f.label}</p>
              <p className="font-bold text-gray-900 mt-0.5">{f.value}</p>
            </div>
          ))}
        </div>
      </div>
      {loan.repaymentSchedule && Array.isArray(loan.repaymentSchedule) && (loan.repaymentSchedule as unknown[]).length > 0 && (
        <div className="card overflow-hidden" data-testid="repayment-schedule">
          <div className="p-4 border-b border-gray-100"><h2 className="font-semibold">Repayment Schedule</h2></div>
          <table className="data-table">
            <thead><tr><th>#</th><th>Due Date</th><th>EMI</th><th>Principal</th><th>Interest</th><th>Status</th></tr></thead>
            <tbody>
              {(loan.repaymentSchedule as Record<string,unknown>[]).slice(0,12).map(r => (
                <tr key={r.id as string} data-testid={`repayment-row-${r.installment_number}`}>
                  <td>{r.installment_number as number}</td>
                  <td className="text-xs">{r.due_date as string}</td>
                  <td>${(r.emi_amount as number).toFixed(2)}</td>
                  <td>${(r.principal_component as number).toFixed(2)}</td>
                  <td>${(r.interest_component as number).toFixed(2)}</td>
                  <td><span className={`badge-${r.status} text-xs px-2 py-0.5 rounded-full`}>{r.status as string}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// LoanApplicationPage.tsx
// ─────────────────────────────────────────────────────────────────────────────
import { useAuthStore } from '../../store/authStore';
import { customersApi } from '../../services/apiClient';

export function LoanApplicationPage() {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const [customers, setCustomers] = useState<Record<string,unknown>[]>([]);
  const [form, setForm] = useState({ customerId:'', loanType:'personal', requestedAmount:'', tenureMonths:'12', purpose:'' });
  const [emi, setEmi] = useState<number|null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (['admin','teller'].includes(user?.role||'')) {
      customersApi.list({ limit:100 }).then(r => setCustomers(r.data.data));
    }
  }, [user]);

  async function calcEmi() {
    if (!form.requestedAmount || !form.tenureMonths) return;
    const rates: Record<string,number> = { personal:8.5, home:6.5, auto:7.5, business:9.0, education:6.0 };
    const res = await loansApi.calculateEmi({ principal: parseFloat(form.requestedAmount), annualRate: rates[form.loanType], tenureMonths: parseInt(form.tenureMonths) });
    setEmi(res.data.data.monthlyEMI);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault(); setError('');
    setLoading(true);
    try {
      await loansApi.apply({ ...form, requestedAmount: parseFloat(form.requestedAmount), tenureMonths: parseInt(form.tenureMonths) });
      navigate('/loans');
    } catch (err: unknown) {
      setError((err as { response?: { data?: { error?: string } } })?.response?.data?.error || 'Application failed');
    } finally { setLoading(false); }
  }

  const f = (k: string, v: string) => setForm(p => ({...p,[k]:v}));

  return (
    <div className="p-6 max-w-lg mx-auto" data-testid="loan-application-page">
      <h1 className="text-2xl font-bold text-gray-900 mb-6">Loan Application</h1>
      <div className="card p-6">
        {error && <div role="alert" data-testid="form-error" className="p-3 mb-5 rounded-lg bg-red-50 border border-red-200 text-red-800 text-sm">{error}</div>}
        <form onSubmit={handleSubmit} data-testid="loan-application-form">
          {['admin','teller'].includes(user?.role||'') && (
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Customer</label>
              <select data-testid="loan-customer-select" value={form.customerId} onChange={e => f('customerId',e.target.value)} required
                className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm outline-none">
                <option value="">Select customer...</option>
                {customers.map(c => <option key={c.id as string} value={c.id as string}>{c.fullName as string} ({c.customerNumber as string})</option>)}
              </select>
            </div>
          )}
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Loan Type</label>
            <select data-testid="loan-type-select" value={form.loanType} onChange={e => f('loanType',e.target.value)}
              className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm outline-none">
              {['personal','home','auto','business','education'].map(t => <option key={t} value={t} className="capitalize">{t}</option>)}
            </select>
          </div>
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Amount (USD)</label>
            <input type="number" data-testid="loan-amount-input" value={form.requestedAmount}
              onChange={e => f('requestedAmount',e.target.value)} onBlur={calcEmi}
              placeholder="10000" min="1000" required
              className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500/20" />
          </div>
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Tenure (months)</label>
            <select data-testid="loan-tenure-select" value={form.tenureMonths} onChange={e => { f('tenureMonths',e.target.value); calcEmi(); }}
              className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm outline-none">
              {[6,12,18,24,36,48,60,84,120,180,240].map(m => <option key={m} value={m}>{m} months</option>)}
            </select>
          </div>
          {emi && <div className="p-3 mb-4 rounded-lg bg-blue-50 border border-blue-200 text-sm" data-testid="emi-preview"><strong>Estimated EMI:</strong> ${emi.toFixed(2)}/month</div>}
          <div className="mb-6">
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Purpose (optional)</label>
            <input type="text" data-testid="loan-purpose-input" value={form.purpose} onChange={e => f('purpose',e.target.value)}
              placeholder="Home renovation, education, etc."
              className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500/20" />
          </div>
          <div className="flex gap-3">
            <button type="button" onClick={() => navigate(-1)} className="px-4 py-2.5 border rounded-lg text-sm hover:bg-gray-50">Cancel</button>
            <button type="submit" disabled={loading} data-testid="loan-submit-button"
              className="flex-1 py-2.5 bg-[var(--color-navy)] text-white text-sm font-semibold rounded-lg hover:bg-[var(--color-navy-800)] disabled:opacity-50">
              {loading ? 'Submitting...' : 'Submit Application'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Stub pages ───────────────────────────────────────────────────────────

export function NotificationsPage() {
  const [notifs, setNotifs] = useState<Record<string,unknown>[]>([]);
  const [loading, setLoading] = useState(true);
  const { notificationsApi } = require('../../services/apiClient');
  useEffect(() => { notificationsApi.list().then((r: {data:{data:unknown[]}}) => setNotifs(r.data.data as Record<string,unknown>[])).finally(() => setLoading(false)); }, []);
  return (
    <div className="p-6" data-testid="notifications-page">
      <h1 className="text-2xl font-bold text-gray-900 mb-6">Notifications</h1>
      <div className="card overflow-hidden">
        {loading ? <div className="p-8 text-center text-gray-400">Loading...</div>
        : notifs.length === 0 ? <div className="p-8 text-center text-gray-400" data-testid="no-notifications">No notifications</div>
        : notifs.map(n => (
          <div key={n.id as string} className={`flex gap-4 p-4 border-b border-gray-100 ${n.is_read ? 'opacity-60' : ''}`} data-testid="notification-item">
            <div className="flex-1">
              <p className="text-sm font-medium text-gray-900">{n.title as string}</p>
              <p className="text-xs text-gray-500 mt-0.5">{n.message as string}</p>
              <p className="text-xs text-gray-400 mt-1">{new Date(n.created_at as string).toLocaleString()}</p>
            </div>
            {!n.is_read && <div className="w-2 h-2 rounded-full bg-blue-500 mt-1 shrink-0" />}
          </div>
        ))}
      </div>
    </div>
  );
}

export function CustomerDetailPage() {
  const { id } = useParams<{id:string}>();
  const [customer, setCustomer] = useState<Record<string,unknown>|null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => { if(id) customersApi.get(id).then((r:{data:{data:unknown}}) => setCustomer(r.data.data as Record<string,unknown>)).finally(() => setLoading(false)); }, [id]);
  if (loading) return <div className="p-6"><div className="skeleton h-48 card" /></div>;
  if (!customer) return <div className="p-6 text-center" data-testid="customer-not-found">Customer not found</div>;
  return (
    <div className="p-6 max-w-3xl" data-testid="customer-detail-page">
      <nav className="text-sm text-gray-500 mb-4"><Link to="/customers" className="hover:text-blue-600">Customers</Link> / {customer.fullName as string}</nav>
      <div className="card p-6 mb-4">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-xl font-bold text-gray-900" data-testid="customer-full-name">{customer.fullName as string}</h1>
            <p className="text-sm text-gray-500">{customer.customerNumber as string} · {customer.email as string}</p>
          </div>
          <span className={`badge-${customer.kycStatus} text-xs px-2 py-1 rounded-full font-medium`}>{customer.kycStatus as string}</span>
        </div>
      </div>
    </div>
  );
}

export function CreateCustomerPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ email:'', firstName:'', lastName:'', phone:'', city:'', country:'US' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const f = (k: string, v: string) => setForm(p => ({...p,[k]:v}));
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault(); setLoading(true);
    try { await customersApi.create(form); navigate('/customers'); }
    catch (err: unknown) { setError((err as {response?:{data?:{error?:string}}})?.response?.data?.error || 'Failed to create customer'); }
    finally { setLoading(false); }
  }
  return (
    <div className="p-6 max-w-lg mx-auto" data-testid="create-customer-page">
      <h1 className="text-2xl font-bold text-gray-900 mb-6">New Customer</h1>
      <div className="card p-6">
        {error && <div role="alert" data-testid="form-error" className="p-3 mb-4 rounded-lg bg-red-50 border border-red-200 text-red-800 text-sm">{error}</div>}
        <form onSubmit={handleSubmit} data-testid="create-customer-form">
          {[{k:'firstName',label:'First Name',ph:'Alice'},{k:'lastName',label:'Last Name',ph:'Johnson'},{k:'email',label:'Email',ph:'alice@example.com',type:'email'},{k:'phone',label:'Phone',ph:'+1-555-123-4567'},{k:'city',label:'City',ph:'Springfield'}].map(f2 => (
            <div key={f2.k} className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-1.5">{f2.label}</label>
              <input type={f2.type||'text'} data-testid={`customer-${f2.k}-input`} value={(form as Record<string,string>)[f2.k]}
                onChange={e => f(f2.k,e.target.value)} placeholder={f2.ph} required={['firstName','lastName','email'].includes(f2.k)}
                className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500/20" />
            </div>
          ))}
          <div className="flex gap-3 mt-2">
            <button type="button" onClick={() => navigate(-1)} className="px-4 py-2.5 border rounded-lg text-sm hover:bg-gray-50">Cancel</button>
            <button type="submit" disabled={loading} data-testid="create-customer-submit"
              className="flex-1 py-2.5 bg-[var(--color-navy)] text-white text-sm font-semibold rounded-lg hover:bg-[var(--color-navy-800)] disabled:opacity-50">
              {loading ? 'Creating...' : 'Create Customer'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function AuditLogsPage() {
  const [logs, setLogs] = useState<Record<string,unknown>[]>([]);
  const [loading, setLoading] = useState(true);
  const { auditApi } = require('../../services/apiClient');
  useEffect(() => { auditApi.logs().then((r:{data:{data:unknown[]}}) => setLogs(r.data.data as Record<string,unknown>[])).finally(() => setLoading(false)); }, []);
  const severityColor = (s: string) => ({low:'bg-gray-100 text-gray-700',medium:'bg-yellow-100 text-yellow-800',high:'bg-orange-100 text-orange-800',critical:'bg-red-100 text-red-800'}[s]||'bg-gray-100 text-gray-700');
  return (
    <div className="p-6" data-testid="audit-logs-page">
      <h1 className="text-2xl font-bold text-gray-900 mb-6">Audit Logs</h1>
      <div className="card overflow-hidden">
        <table className="data-table" data-testid="audit-logs-table">
          <thead><tr><th>Timestamp</th><th>User</th><th>Action</th><th>Resource</th><th>Severity</th><th>Description</th></tr></thead>
          <tbody>
            {loading ? <tr><td colSpan={6} className="text-center py-8 text-gray-400">Loading...</td></tr>
            : logs.map(l => (
              <tr key={l.id as string} data-testid="audit-log-row">
                <td className="text-xs text-gray-500">{new Date(l.created_at as string).toLocaleString()}</td>
                <td className="text-xs">{l.user_email as string || '—'}</td>
                <td className="font-mono text-xs font-medium">{l.action as string}</td>
                <td className="text-xs capitalize">{l.resource_type as string}</td>
                <td><span className={`text-xs px-2 py-0.5 rounded-full font-medium ${severityColor(l.severity as string)}`}>{l.severity as string}</span></td>
                <td className="text-xs text-gray-500 max-w-48 truncate">{l.description as string}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function ProfilePage() {
  const { user } = useAuthStore();
  return (
    <div className="p-6 max-w-lg" data-testid="profile-page">
      <h1 className="text-2xl font-bold text-gray-900 mb-6">My Profile</h1>
      <div className="card p-6">
        <div className="flex items-center gap-4 mb-6">
          <div className="w-14 h-14 rounded-full bg-[var(--color-navy)] text-white text-lg font-bold flex items-center justify-center">
            {user?.firstName?.[0]}{user?.lastName?.[0]}
          </div>
          <div>
            <p className="font-semibold text-gray-900 text-lg" data-testid="profile-name">{user?.firstName} {user?.lastName}</p>
            <p className="text-gray-500 text-sm" data-testid="profile-email">{user?.email}</p>
            <span className="text-xs px-2 py-0.5 bg-blue-100 text-blue-800 rounded-full font-medium capitalize" data-testid="profile-role">{user?.role}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default LoansPage;
