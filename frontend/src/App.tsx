import React, { useEffect } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuthStore } from './store/authStore';

// Layouts
import AppLayout from './components/layout/AppLayout';
import AuthLayout from './components/layout/AuthLayout';

// Auth pages
import LoginPage from './components/auth/LoginPage';

// App pages
import DashboardPage from './components/dashboard/DashboardPage';
import CustomersPage from './components/customers/CustomersPage';
import CustomerDetailPage from './components/customers/CustomerDetailPage';
import CreateCustomerPage from './components/customers/CreateCustomerPage';
import AccountsPage from './components/accounts/AccountsPage';
import AccountDetailPage from './components/accounts/AccountDetailPage';
import TransactionsPage from './components/transactions/TransactionsPage';
import DepositPage from './components/transactions/DepositPage';
import WithdrawPage from './components/transactions/WithdrawPage';
import TransferPage from './components/transactions/TransferPage';
import LoansPage from './components/loans/LoansPage';
import LoanDetailPage from './components/loans/LoanDetailPage';
import LoanApplicationPage from './components/loans/LoanApplicationPage';
import NotificationsPage from './components/notifications/NotificationsPage';
import AuditLogsPage from './components/dashboard/AuditLogsPage';
import ProfilePage from './components/auth/ProfilePage';

// Guards
function ProtectedRoute({ children, roles }: { children: React.ReactNode; roles?: string[] }) {
  const { user, isAuthenticated } = useAuthStore();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (roles && user && !roles.includes(user.role)) {
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
}

function PublicOnlyRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuthStore();
  return isAuthenticated ? <Navigate to="/dashboard" replace /> : <>{children}</>;
}

export default function App() {
  const { initialize } = useAuthStore();

  useEffect(() => {
    initialize();
  }, [initialize]);

  return (
    <Routes>
      {/* Public routes */}
      <Route element={<AuthLayout />}>
        <Route
          path="/login"
          element={
            <PublicOnlyRoute>
              <LoginPage />
            </PublicOnlyRoute>
          }
        />
      </Route>

      {/* Protected app routes */}
      <Route
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/notifications" element={<NotificationsPage />} />

        {/* Customer management */}
        <Route
          path="/customers"
          element={
            <ProtectedRoute roles={['admin', 'teller', 'auditor']}>
              <CustomersPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/customers/new"
          element={
            <ProtectedRoute roles={['admin', 'teller']}>
              <CreateCustomerPage />
            </ProtectedRoute>
          }
        />
        <Route path="/customers/:id" element={<CustomerDetailPage />} />

        {/* Accounts */}
        <Route path="/accounts" element={<AccountsPage />} />
        <Route path="/accounts/:id" element={<AccountDetailPage />} />

        {/* Transactions */}
        <Route path="/transactions" element={<TransactionsPage />} />
        <Route
          path="/transactions/deposit"
          element={
            <ProtectedRoute roles={['admin', 'teller']}>
              <DepositPage />
            </ProtectedRoute>
          }
        />
        <Route path="/transactions/withdraw" element={<WithdrawPage />} />
        <Route path="/transactions/transfer" element={<TransferPage />} />

        {/* Loans */}
        <Route path="/loans" element={<LoansPage />} />
        <Route path="/loans/apply" element={<LoanApplicationPage />} />
        <Route path="/loans/:id" element={<LoanDetailPage />} />

        {/* Admin only */}
        <Route
          path="/audit"
          element={
            <ProtectedRoute roles={['admin', 'auditor']}>
              <AuditLogsPage />
            </ProtectedRoute>
          }
        />
      </Route>

      {/* 404 */}
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
