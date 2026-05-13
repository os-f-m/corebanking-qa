import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';

export default function LoginPage() {
  const navigate = useNavigate();
  const { login, isLoading, error, clearError } = useAuthStore();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    clearError();
    try {
      await login(email, password);
      navigate('/dashboard');
    } catch {
      // error is set in store
    }
  }

  return (
    <div className="min-h-screen bg-[var(--color-navy)] flex items-center justify-center p-4">
      {/* Background decoration */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-32 -right-32 w-96 h-96 rounded-full bg-blue-600/10" />
        <div className="absolute -bottom-32 -left-32 w-96 h-96 rounded-full bg-gold-500/5" />
      </div>

      <div className="relative w-full max-w-md">
        {/* Logo / Header */}
        <div className="text-center mb-8" data-testid="login-header">
          <div
            className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-[var(--color-gold)] mb-4"
            data-testid="app-logo"
          >
            <svg width="32" height="32" viewBox="0 0 32 32" fill="none" className="text-white">
              <path d="M4 12L16 4L28 12V28H20V20H12V28H4V12Z" fill="currentColor" />
              <rect x="13" y="13" width="6" height="6" fill="white" opacity="0.4" />
            </svg>
          </div>
          <h1 className="text-3xl font-bold text-white tracking-tight">CoreBanking</h1>
          <p className="text-blue-200 mt-1 text-sm">Secure Banking Platform</p>
        </div>

        {/* Login Card */}
        <div className="card bg-white/95 backdrop-blur-sm p-8 shadow-2xl" data-testid="login-card">
          <h2 className="text-xl font-semibold text-gray-900 mb-1">Sign in to your account</h2>
          <p className="text-sm text-gray-500 mb-6">Enter your credentials to access the system</p>

          {/* Error Banner */}
          {error && (
            <div
              role="alert"
              data-testid="login-error"
              className="flex items-start gap-3 p-3 mb-5 rounded-lg bg-red-50 border border-red-200 text-red-800 text-sm"
            >
              <svg className="w-4 h-4 mt-0.5 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
              </svg>
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate data-testid="login-form">
            {/* Email */}
            <div className="mb-4">
              <label
                htmlFor="email"
                className="block text-sm font-medium text-gray-700 mb-1.5"
              >
                Email address
              </label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                required
                data-testid="login-email-input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@corebank.test"
                className="w-full px-3.5 py-2.5 rounded-lg border border-gray-300 text-sm
                           focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20
                           transition-all duration-150 outline-none
                           placeholder:text-gray-400"
              />
            </div>

            {/* Password */}
            <div className="mb-6">
              <label
                htmlFor="password"
                className="block text-sm font-medium text-gray-700 mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  data-testid="login-password-input"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 pr-10 rounded-lg border border-gray-300 text-sm
                             focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20
                             transition-all duration-150 outline-none"
                />
                <button
                  type="button"
                  data-testid="toggle-password-visibility"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? (
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                    </svg>
                  ) : (
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                    </svg>
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading || !email || !password}
              data-testid="login-submit-button"
              className="w-full py-2.5 px-4 bg-[var(--color-navy)] hover:bg-[var(--color-navy-800)]
                         text-white text-sm font-semibold rounded-lg
                         transition-all duration-150
                         disabled:opacity-50 disabled:cursor-not-allowed
                         focus:ring-2 focus:ring-blue-500/30"
            >
              {isLoading ? (
                <span className="flex items-center justify-center gap-2" data-testid="login-loading">
                  <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  Signing in...
                </span>
              ) : 'Sign in'}
            </button>
          </form>

          {/* Test credentials hint */}
          <div className="mt-6 p-3 rounded-lg bg-blue-50 border border-blue-100" data-testid="test-credentials-hint">
            <p className="text-xs font-semibold text-blue-700 mb-1.5">Test Credentials</p>
            <div className="space-y-1">
              {[
                { role: 'Admin', email: 'admin@corebank.test', pw: 'Admin@1234' },
                { role: 'Teller', email: 'teller@corebank.test', pw: 'Teller@1234' },
                { role: 'Customer', email: 'alice@corebank.test', pw: 'Alice@1234' },
              ].map(({ role, email: e, pw }) => (
                <button
                  key={role}
                  type="button"
                  data-testid={`quick-login-${role.toLowerCase()}`}
                  onClick={() => { setEmail(e); setPassword(pw); }}
                  className="block w-full text-left text-xs text-blue-600 hover:text-blue-800 hover:bg-blue-100
                             rounded px-2 py-1 transition-colors font-mono"
                >
                  <span className="font-semibold not-italic">{role}:</span> {e}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
