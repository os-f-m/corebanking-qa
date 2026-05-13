import React, { useState, useEffect } from 'react';
import { Outlet, NavLink, useNavigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';

const NAV_ITEMS = [
  {
    label: 'Dashboard',
    path: '/dashboard',
    icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6',
    roles: ['admin', 'teller', 'customer', 'auditor'],
    testId: 'nav-dashboard',
  },
  {
    label: 'Customers',
    path: '/customers',
    icon: 'M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z',
    roles: ['admin', 'teller', 'auditor'],
    testId: 'nav-customers',
  },
  {
    label: 'Accounts',
    path: '/accounts',
    icon: 'M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z',
    roles: ['admin', 'teller', 'customer', 'auditor'],
    testId: 'nav-accounts',
  },
  {
    label: 'Transactions',
    path: '/transactions',
    icon: 'M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4',
    roles: ['admin', 'teller', 'customer', 'auditor'],
    testId: 'nav-transactions',
  },
  {
    label: 'Loans',
    path: '/loans',
    icon: 'M9 14l6-6m-5.5.5h.01m4.99 5h.01M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16l3.5-2 3.5 2 3.5-2 3.5 2z',
    roles: ['admin', 'teller', 'customer', 'auditor'],
    testId: 'nav-loans',
  },
  {
    label: 'Audit Logs',
    path: '/audit',
    icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01',
    roles: ['admin', 'auditor'],
    testId: 'nav-audit',
  },
];

export default function AppLayout() {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [loggingOut, setLoggingOut] = useState(false);

  const visibleNav = NAV_ITEMS.filter((item) => user && item.roles.includes(user.role));

  async function handleLogout() {
    setLoggingOut(true);
    await logout();
    navigate('/login');
  }

  const roleColors: Record<string, string> = {
    admin: 'bg-purple-100 text-purple-800',
    teller: 'bg-blue-100 text-blue-800',
    customer: 'bg-green-100 text-green-800',
    auditor: 'bg-orange-100 text-orange-800',
  };

  return (
    <div className="flex h-screen bg-[var(--color-surface)] overflow-hidden" data-testid="app-layout">
      {/* ─── Sidebar ─── */}
      <aside
        data-testid="sidebar"
        className={`flex flex-col bg-[var(--color-navy)] text-white transition-all duration-300 ${sidebarOpen ? 'w-60' : 'w-16'}`}
      >
        {/* Brand */}
        <div className="flex items-center gap-3 px-4 py-5 border-b border-white/10">
          <div className="w-8 h-8 rounded-lg bg-[var(--color-gold)] flex items-center justify-center shrink-0">
            <svg width="18" height="18" viewBox="0 0 32 32" fill="white">
              <path d="M4 12L16 4L28 12V28H20V20H12V28H4V12Z" />
            </svg>
          </div>
          {sidebarOpen && (
            <div>
              <p className="font-bold text-sm leading-none">CoreBanking</p>
              <p className="text-blue-300 text-xs">QA Platform</p>
            </div>
          )}
        </div>

        {/* Navigation */}
        <nav className="flex-1 py-4 overflow-y-auto" data-testid="main-nav">
          {visibleNav.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              data-testid={item.testId}
              className={({ isActive }) =>
                `flex items-center gap-3 px-4 py-2.5 mx-2 rounded-lg text-sm font-medium transition-all
                 ${isActive
                  ? 'bg-white/15 text-white'
                  : 'text-blue-200 hover:bg-white/10 hover:text-white'
                }`
              }
            >
              <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d={item.icon} />
              </svg>
              {sidebarOpen && <span>{item.label}</span>}
            </NavLink>
          ))}
        </nav>

        {/* User section */}
        <div className="border-t border-white/10 p-3">
          {sidebarOpen ? (
            <div data-testid="user-info">
              <div className="flex items-center gap-2 px-2 py-1.5 mb-1">
                <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center text-xs font-bold shrink-0">
                  {user?.firstName?.[0]}{user?.lastName?.[0]}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-white truncate">{user?.firstName} {user?.lastName}</p>
                  <span className={`text-xs px-1.5 py-0.5 rounded font-medium ${roleColors[user?.role || 'customer']}`}>
                    {user?.role}
                  </span>
                </div>
              </div>
              <button
                onClick={handleLogout}
                disabled={loggingOut}
                data-testid="logout-button"
                className="w-full flex items-center gap-2 px-2 py-2 rounded-lg text-blue-200 hover:bg-white/10 hover:text-white text-sm transition-colors"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                </svg>
                {loggingOut ? 'Signing out...' : 'Sign out'}
              </button>
            </div>
          ) : (
            <button onClick={handleLogout} data-testid="logout-button-compact" className="w-full flex justify-center p-2 text-blue-200 hover:text-white">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7" />
              </svg>
            </button>
          )}
        </div>
      </aside>

      {/* ─── Main content ─── */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top bar */}
        <header className="bg-white border-b border-gray-200 px-6 py-3 flex items-center justify-between" data-testid="top-bar">
          <div className="flex items-center gap-4">
            <button
              onClick={() => setSidebarOpen((v) => !v)}
              data-testid="sidebar-toggle"
              className="text-gray-500 hover:text-gray-700 transition-colors"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <nav aria-label="Breadcrumb" data-testid="breadcrumb">
              <span className="text-sm text-gray-500 capitalize">
                {location.pathname.split('/').filter(Boolean).join(' / ')}
              </span>
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <NavLink
              to="/notifications"
              data-testid="notifications-bell"
              className="relative text-gray-500 hover:text-gray-700"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
              </svg>
            </NavLink>
            <NavLink
              to="/profile"
              data-testid="profile-link"
              className="w-8 h-8 rounded-full bg-[var(--color-navy)] text-white text-xs font-bold flex items-center justify-center"
            >
              {user?.firstName?.[0]}{user?.lastName?.[0]}
            </NavLink>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto" data-testid="main-content">
          <div className="page-enter">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
