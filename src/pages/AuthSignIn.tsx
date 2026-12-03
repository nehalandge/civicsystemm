import React, { useState } from 'react';
import { useCivic } from '../context/CivicContext';

export const AuthSignIn: React.FC = () => {
  const { navigate, signIn, registerCitizen, switchPersona } = useCivic();
  const [authMode, setAuthMode] = useState<'signin' | 'register'>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('rohan.deshmukh@example.in');
  const [password, setPassword] = useState('••••••••••••');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  const handleModeChange = (mode: 'signin' | 'register') => {
    setAuthMode(mode);
    setFeedback(null);
    if (mode === 'register') {
      setEmail('');
      setPassword('');
    } else {
      setEmail('rohan.deshmukh@example.in');
      setPassword('••••••••••••');
    }
  };

  const showResetNotice = () => {
    setFeedback({
      type: 'success',
      message:
        'If an account matches that email, a single-use password reset link (valid for 15 minutes) has been queued.',
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (authMode === 'register') {
      const res = registerCitizen(name, email, password);
      if (!res.ok) {
        setFeedback({ type: 'error', message: res.error || 'Registration failed.' });
        return;
      }
      navigate('citizen-dashboard');
    } else {
      const res = signIn(email, password);
      if (!res.ok) {
        setFeedback({ type: 'error', message: res.error || 'Sign-in failed.' });
        return;
      }
      navigate('citizen-dashboard');
    }
  };

  const handleStaffContinue = () => {
    switchPersona('admin');
    navigate('admin-triage');
  };

  return (
    <div className="min-h-screen flex flex-col justify-between p-gutter-md sm:p-gutter-lg bg-light-surface text-light-on-surface">
      {/* Minimal Auth Top Bar */}
      <div className="max-w-5xl w-full mx-auto flex items-center justify-between">
        <button
          type="button"
          onClick={() => navigate('landing')}
          className="inline-flex items-center gap-gutter-xs text-light-on-surface-variant hover:text-light-on-surface font-label text-label-lg transition-colors duration-state-change ease-state-change"
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            arrow_back
          </span>
          <span>Back to Nagpur Civic</span>
        </button>
        <span className="font-body text-body-sm text-light-on-surface-variant">
          Emergency? Call 112
        </span>
      </div>

      {/* Centered Auth Card */}
      <main className="w-full max-w-md mx-auto my-gutter-xl">
        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md">
          <header className="flex flex-col gap-gutter-xs">
            <div className="flex items-center gap-gutter-sm">
              <span className="w-8 h-8 rounded bg-light-primary text-light-on-primary inline-flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  account_balance
                </span>
              </span>
              <h1 className="font-headline text-headline-md text-light-on-surface">
                Access Nagpur Civic
              </h1>
            </div>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Sign in or register with your email to submit and track civic reports securely.
            </p>
          </header>

          {/* Mode Switcher Tabs */}
          <div
            role="tablist"
            aria-label="Authentication mode"
            className="grid grid-cols-2 gap-gutter-xs p-gutter-xs rounded bg-light-surface-container-low border border-light-outline-variant"
          >
            <button
              type="button"
              role="tab"
              aria-selected={authMode === 'signin'}
              onClick={() => handleModeChange('signin')}
              className={`px-gutter-sm py-gutter-xs rounded font-label text-label-sm transition-colors duration-state-change ease-state-change ${
                authMode === 'signin'
                  ? 'bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant'
                  : 'text-light-on-surface-variant hover:text-light-on-surface'
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={authMode === 'register'}
              onClick={() => handleModeChange('register')}
              className={`px-gutter-sm py-gutter-xs rounded font-label text-label-sm transition-colors duration-state-change ease-state-change ${
                authMode === 'register'
                  ? 'bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant'
                  : 'text-light-on-surface-variant hover:text-light-on-surface'
              }`}
            >
              Register
            </button>
          </div>

          {/* Sign In / Register Form */}
          <form className="flex flex-col gap-gutter-md" onSubmit={handleSubmit}>
            {authMode === 'register' && (
              <div className="flex flex-col gap-gutter-xs">
                <label htmlFor="auth-name" className="font-label text-label-sm text-light-on-surface">
                  Full name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Rohan Deshmukh"
                  className="w-full px-gutter-sm py-gutter-sm rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-body-md focus:outline-none focus:ring-2 focus:ring-light-primary"
                />
              </div>
            )}

            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="auth-email" className="font-label text-label-sm text-light-on-surface">
                Email address
              </label>
              <input
                id="auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.in"
                className="w-full px-gutter-sm py-gutter-sm rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-body-md focus:outline-none focus:ring-2 focus:ring-light-primary"
              />
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="auth-password"
                  className="font-label text-label-sm text-light-on-surface"
                >
                  Password
                </label>
                <button
                  type="button"
                  onClick={showResetNotice}
                  className="text-light-primary hover:underline font-label text-label-sm"
                >
                  Forgot password?
                </button>
              </div>
              <input
                id="auth-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="w-full px-gutter-sm py-gutter-sm rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-body-md focus:outline-none focus:ring-2 focus:ring-light-primary"
              />
            </div>

            {feedback && (
              <div
                role="alert"
                className={`p-gutter-sm rounded font-body text-body-sm ${
                  feedback.type === 'error'
                    ? 'bg-light-error-container text-light-on-error-container'
                    : 'bg-success-container text-on-success-container'
                }`}
              >
                {feedback.message}
              </div>
            )}

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-colors duration-state-change ease-state-change"
            >
              <span>
                {authMode === 'register' ? 'Create resident account' : 'Sign in as resident'}
              </span>
            </button>
          </form>

          {/* Staff & Quick Role Access Divider */}
          <div className="pt-gutter-md border-t border-light-outline-variant flex flex-col gap-gutter-sm">
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Municipal staff accounts are provisioned by an authorized administrator. Quick pilot role access:
            </p>
            <div className="grid grid-cols-2 gap-gutter-xs">
              <button
                type="button"
                onClick={() => {
                  switchPersona('citizen');
                  navigate('citizen-dashboard');
                }}
                className="px-gutter-sm py-gutter-xs rounded border border-light-outline-variant bg-light-surface-container-low text-light-on-surface font-label text-label-sm hover:bg-light-surface-container text-left"
              >
                Resident (Rohan)
              </button>
              <button
                type="button"
                onClick={handleStaffContinue}
                className="px-gutter-sm py-gutter-xs rounded border border-light-outline-variant bg-light-surface-container-low text-light-on-surface font-label text-label-sm hover:bg-light-surface-container text-left"
              >
                Triage Admin (Ananya)
              </button>
              <button
                type="button"
                onClick={() => {
                  switchPersona('department_officer');
                  navigate('department-queue');
                }}
                className="px-gutter-sm py-gutter-xs rounded border border-light-outline-variant bg-light-surface-container-low text-light-on-surface font-label text-label-sm hover:bg-light-surface-container text-left"
              >
                Dept Officer (Prashant)
              </button>
              <button
                type="button"
                onClick={() => {
                  switchPersona('field_worker');
                  navigate('department-queue');
                }}
                className="px-gutter-sm py-gutter-xs rounded border border-light-outline-variant bg-light-surface-container-low text-light-on-surface font-label text-label-sm hover:bg-light-surface-container text-left"
              >
                Field Worker (Rajesh)
              </button>
              <button
                type="button"
                onClick={() => {
                  switchPersona('operations_lead');
                  navigate('operations');
                }}
                className="px-gutter-sm py-gutter-xs rounded border border-light-outline-variant bg-light-surface-container-low text-light-on-surface font-label text-label-sm hover:bg-light-surface-container text-left"
              >
                Ops Lead (Meera)
              </button>
              <button
                type="button"
                onClick={() => {
                  switchPersona('auditor');
                  navigate('audit-log');
                }}
                className="px-gutter-sm py-gutter-xs rounded border border-light-outline-variant bg-light-surface-container-low text-light-on-surface font-label text-label-sm hover:bg-light-surface-container text-left"
              >
                Auditor (Read-only)
              </button>
            </div>
          </div>
        </article>
      </main>

      <footer className="max-w-5xl w-full mx-auto text-center">
        <p className="font-body text-body-sm text-light-on-surface-variant">
          We collect only the details needed to handle your report and send status notifications.
        </p>
      </footer>
    </div>
  );
};
