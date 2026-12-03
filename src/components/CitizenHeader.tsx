import React, { useState } from 'react';
import { useCivic } from '../context/CivicContext';
import { PILOT_WARDS } from '../data/seedData';
import { PilotWard } from '../types/civic';

export const CitizenHeader: React.FC = () => {
  const {
    route,
    navigate,
    currentUser,
    signOut,
    updateCitizenProfile,
    switchPersona,
    resetPilotDemoData,
  } = useCivic();

  const [profileOpen, setProfileOpen] = useState(false);
  const [nameInput, setNameInput] = useState(currentUser?.name || '');
  const [wardInput, setWardInput] = useState<PilotWard>(
    currentUser?.wardPreference || 'Ward 14 · Dharampeth'
  );
  const [notifEnabled, setNotifEnabled] = useState(
    currentUser?.emailNotificationsEnabled ?? true
  );
  const [savedToast, setSavedToast] = useState(false);

  const openProfile = () => {
    setNameInput(currentUser?.name || '');
    setWardInput(currentUser?.wardPreference || 'Ward 14 · Dharampeth');
    setNotifEnabled(currentUser?.emailNotificationsEnabled ?? true);
    setSavedToast(false);
    setProfileOpen(true);
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateCitizenProfile(nameInput, wardInput, notifEnabled);
    setSavedToast(true);
  };

  const goStaffPortal = () => {
    if (!currentUser || currentUser.role === 'citizen') {
      switchPersona('admin');
    }
    navigate('admin-triage');
  };

  return (
    <>
      <header className="bg-light-surface-container-lowest border-b border-light-outline-variant sticky top-0 z-20">
        <div className="max-w-5xl mx-auto px-gutter-md sm:px-gutter-lg py-gutter-sm flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-lg">
            <button
              type="button"
              onClick={() => navigate('landing')}
              className="flex items-center gap-gutter-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary rounded text-left"
            >
              <span className="w-8 h-8 rounded bg-light-primary text-light-on-primary inline-flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  account_balance
                </span>
              </span>
              <span className="flex flex-col">
                <span className="font-title text-title-md text-light-on-surface leading-none whitespace-nowrap">
                  Nagpur Civic
                </span>
                <span className="font-body text-body-sm text-light-on-surface-variant whitespace-nowrap">
                  Resident Portal · Pilot
                </span>
              </span>
            </button>

            <nav aria-label="Citizen navigation" className="flex items-center gap-gutter-xs">
              <button
                type="button"
                onClick={() => navigate('landing')}
                aria-current={route === 'landing' ? 'page' : undefined}
                className={`px-gutter-sm py-gutter-xs rounded font-label text-label-lg whitespace-nowrap shrink-0 transition-colors duration-state-change ease-state-change ${
                  route === 'landing'
                    ? 'bg-light-surface-variant text-light-primary'
                    : 'text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface'
                }`}
              >
                Home
              </button>
              <button
                type="button"
                onClick={() => navigate(currentUser ? 'citizen-dashboard' : 'auth')}
                aria-current={
                  route === 'citizen-dashboard' || route === 'case-detail' ? 'page' : undefined
                }
                className={`px-gutter-sm py-gutter-xs rounded font-label text-label-lg whitespace-nowrap shrink-0 transition-colors duration-state-change ease-state-change ${
                  route === 'citizen-dashboard' || route === 'case-detail'
                    ? 'bg-light-surface-variant text-light-primary'
                    : 'text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface'
                }`}
              >
                My reports
              </button>
              <button
                type="button"
                onClick={() => navigate('report-issue')}
                aria-current={route === 'report-issue' ? 'page' : undefined}
                className={`px-gutter-sm py-gutter-xs rounded font-label text-label-lg whitespace-nowrap shrink-0 transition-colors duration-state-change ease-state-change ${
                  route === 'report-issue'
                    ? 'bg-light-surface-variant text-light-primary'
                    : 'text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface'
                }`}
              >
                Report issue
              </button>
            </nav>
          </div>

          <div className="flex items-center gap-gutter-sm">
            <button
              type="button"
              onClick={goStaffPortal}
              className="px-gutter-sm py-gutter-xs rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant hover:text-light-on-surface font-label text-label-sm whitespace-nowrap shrink-0 transition-colors duration-state-change ease-state-change"
            >
              Staff portal
            </button>

            {currentUser ? (
              <button
                type="button"
                onClick={openProfile}
                className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded border border-light-outline-variant bg-light-surface-container-low text-light-on-surface font-label text-label-sm whitespace-nowrap shrink-0 hover:bg-light-surface-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
              >
                <span>{currentUser.name}</span>
                <span className="material-symbols-outlined text-body-md text-light-on-surface-variant" aria-hidden="true">
                  expand_more
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigate('auth')}
                className="px-gutter-md py-gutter-xs rounded bg-light-primary text-light-on-primary font-label text-label-sm whitespace-nowrap shrink-0 hover:bg-light-primary-container transition-colors duration-state-change ease-state-change"
              >
                Sign in
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Citizen Profile & Notification Preferences Modal (FR-CIT-01) */}
      {profileOpen && currentUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-light-on-surface/40 p-gutter-md">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="profile-dialog-title"
            className="w-full max-w-md bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md"
          >
            <div className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-sm">
              <h2 id="profile-dialog-title" className="font-headline text-headline-md text-light-on-surface">
                Profile &amp; notification preferences
              </h2>
              <button
                type="button"
                onClick={() => setProfileOpen(false)}
                aria-label="Close profile preferences"
                className="w-9 h-9 rounded border border-light-outline-variant inline-flex items-center justify-center hover:bg-light-surface-container-low"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  close
                </span>
              </button>
            </div>

            <form onSubmit={handleSaveProfile} className="flex flex-col gap-gutter-md">
              <div className="p-gutter-sm rounded bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-gutter-xs">
                <div className="flex items-center justify-between text-body-sm">
                  <span className="text-light-on-surface-variant">Account ID (protected)</span>
                  <span className="font-mono text-mono-sm text-light-on-surface">{currentUser.id}</span>
                </div>
                <div className="flex items-center justify-between text-body-sm">
                  <span className="text-light-on-surface-variant">Registered email</span>
                  <span className="font-body text-body-sm text-light-on-surface">{currentUser.email}</span>
                </div>
                <div className="flex items-center justify-between text-body-sm">
                  <span className="text-light-on-surface-variant">Role &amp; verification</span>
                  <span className="font-label text-label-sm text-success">
                    {currentUser.role} · Email verified
                  </span>
                </div>
              </div>

              <div className="flex flex-col gap-gutter-xs">
                <label htmlFor="profile-name" className="font-label text-label-sm text-light-on-surface">
                  Full name
                </label>
                <input
                  id="profile-name"
                  type="text"
                  required
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  className="w-full px-gutter-sm py-gutter-sm rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-body-md focus:outline-none focus:ring-2 focus:ring-light-primary"
                />
              </div>

              <div className="flex flex-col gap-gutter-xs">
                <label htmlFor="profile-ward" className="font-label text-label-sm text-light-on-surface">
                  Default pilot ward
                </label>
                <select
                  id="profile-ward"
                  value={wardInput}
                  onChange={(e) => setWardInput(e.target.value as PilotWard)}
                  className="w-full px-gutter-sm py-gutter-sm rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-body-md focus:outline-none focus:ring-2 focus:ring-light-primary"
                >
                  {PILOT_WARDS.map((w) => (
                    <option key={w.value} value={w.value}>
                      {w.value}
                    </option>
                  ))}
                </select>
              </div>

              <label className="flex items-start gap-gutter-sm p-gutter-sm rounded border border-light-outline-variant bg-light-surface-container-low cursor-pointer">
                <input
                  type="checkbox"
                  checked={notifEnabled}
                  onChange={(e) => setNotifEnabled(e.target.checked)}
                  className="mt-1 rounded border-light-outline text-light-primary focus:ring-light-primary"
                />
                <span className="flex flex-col">
                  <span className="font-label text-label-sm text-light-on-surface">
                    Email notifications for status changes
                  </span>
                  <span className="font-body text-body-sm text-light-on-surface-variant">
                    Receive confirmation and department/resolution updates without exposing case details in subject lines.
                  </span>
                </span>
              </label>

              {savedToast && (
                <div className="p-gutter-sm rounded bg-success-container text-on-success-container font-body text-body-sm">
                  Profile preferences saved.
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
                <div className="flex items-center gap-gutter-sm">
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      signOut();
                    }}
                    className="px-gutter-sm py-gutter-xs rounded border border-light-error text-light-error font-label text-label-sm hover:bg-light-error-container whitespace-nowrap"
                  >
                    Sign out
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      resetPilotDemoData();
                    }}
                    className="px-gutter-sm py-gutter-xs rounded border border-light-outline-variant text-light-on-surface-variant font-label text-label-sm hover:bg-light-surface-container-low whitespace-nowrap"
                  >
                    Reset demo
                  </button>
                </div>
                <div className="flex items-center gap-gutter-sm">
                  <button
                    type="button"
                    onClick={() => setProfileOpen(false)}
                    className="px-gutter-md py-gutter-sm rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-label-sm hover:bg-light-surface-container-low whitespace-nowrap"
                  >
                    Close
                  </button>
                  <button
                    type="submit"
                    className="px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-sm hover:bg-light-primary-container whitespace-nowrap"
                  >
                    Save changes
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
