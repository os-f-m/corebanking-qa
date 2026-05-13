import React, { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { customersApi } from '../../services/apiClient';

interface Customer {
  id: string;
  customerNumber: string;
  fullName: string;
  email: string;
  phone: string;
  kycStatus: string;
  userStatus: string;
  createdAt: string;
}

export default function CustomersPage() {
  const navigate = useNavigate();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [kycFilter, setKycFilter] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const limit = 20;

  const fetchCustomers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await customersApi.list({ page, limit, search: search || undefined, kycStatus: kycFilter || undefined });
      setCustomers(res.data.data);
      setTotal(parseInt(res.headers['x-total-count'] || '0'));
    } catch {
      setCustomers([]);
    } finally {
      setLoading(false);
    }
  }, [page, search, kycFilter]);

  useEffect(() => { fetchCustomers(); }, [fetchCustomers]);

  const kycBadge = (status: string) => (
    <span className={`badge-${status} text-xs px-2 py-0.5 rounded-full font-medium`}>{status}</span>
  );

  return (
    <div className="p-6" data-testid="customers-page">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Customers</h1>
          <p className="text-sm text-gray-500 mt-0.5">{total} total customers</p>
        </div>
        <Link
          to="/customers/new"
          data-testid="create-customer-button"
          className="flex items-center gap-2 px-4 py-2 bg-[var(--color-navy)] text-white text-sm font-semibold rounded-lg hover:bg-[var(--color-navy-800)] transition-colors"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          New Customer
        </Link>
      </div>

      {/* Filters */}
      <div className="card p-4 mb-4 flex flex-wrap gap-3" data-testid="customer-filters">
        <div className="flex-1 min-w-48">
          <input
            type="text"
            data-testid="customer-search-input"
            placeholder="Search by name, email, or customer #"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
          />
        </div>
        <select
          data-testid="kyc-status-filter"
          value={kycFilter}
          onChange={(e) => { setKycFilter(e.target.value); setPage(1); }}
          className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500/20 outline-none"
        >
          <option value="">All KYC Statuses</option>
          <option value="pending">Pending</option>
          <option value="in_review">In Review</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>

      {/* Table */}
      <div className="card overflow-hidden" data-testid="customers-table-container">
        <table className="data-table" data-testid="customers-table">
          <thead>
            <tr>
              <th>Customer #</th>
              <th>Name</th>
              <th>Email</th>
              <th>Phone</th>
              <th>KYC Status</th>
              <th>Account Status</th>
              <th>Joined</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={i} data-testid="customer-row-skeleton">
                  {Array.from({ length: 8 }).map((_, j) => (
                    <td key={j}><div className="skeleton h-5 w-full" /></td>
                  ))}
                </tr>
              ))
            ) : customers.length === 0 ? (
              <tr>
                <td colSpan={8} className="text-center py-12 text-gray-400" data-testid="no-customers">
                  No customers found
                </td>
              </tr>
            ) : (
              customers.map((c) => (
                <tr key={c.id} data-testid={`customer-row-${c.id}`} className="cursor-pointer" onClick={() => navigate(`/customers/${c.id}`)}>
                  <td className="font-mono text-xs" data-testid="customer-number">{c.customerNumber}</td>
                  <td className="font-medium" data-testid="customer-name">{c.fullName}</td>
                  <td className="text-gray-600" data-testid="customer-email">{c.email}</td>
                  <td className="text-gray-600">{c.phone || '—'}</td>
                  <td data-testid="customer-kyc-status">{kycBadge(c.kycStatus)}</td>
                  <td>{kycBadge(c.userStatus)}</td>
                  <td className="text-gray-500 text-xs">{new Date(c.createdAt).toLocaleDateString()}</td>
                  <td>
                    <Link
                      to={`/customers/${c.id}`}
                      data-testid={`view-customer-${c.id}`}
                      className="text-blue-600 hover:text-blue-800 text-xs font-medium"
                      onClick={(e) => e.stopPropagation()}
                    >
                      View →
                    </Link>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>

        {/* Pagination */}
        {total > limit && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100" data-testid="pagination">
            <p className="text-sm text-gray-500">
              Showing {((page - 1) * limit) + 1}–{Math.min(page * limit, total)} of {total}
            </p>
            <div className="flex gap-2">
              <button
                disabled={page === 1}
                onClick={() => setPage((p) => p - 1)}
                data-testid="pagination-prev"
                className="px-3 py-1.5 text-sm border rounded-lg disabled:opacity-40 hover:bg-gray-50"
              >
                Previous
              </button>
              <button
                disabled={page * limit >= total}
                onClick={() => setPage((p) => p + 1)}
                data-testid="pagination-next"
                className="px-3 py-1.5 text-sm border rounded-lg disabled:opacity-40 hover:bg-gray-50"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
