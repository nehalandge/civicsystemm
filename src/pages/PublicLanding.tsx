import React, { useState } from 'react';
import { useCivic } from '../context/CivicContext';
import { ISSUE_CATEGORIES } from '../data/seedData';
import { CitizenHeader } from '../components/CitizenHeader';
import { Footer } from '../components/Footer';

export const PublicLanding: React.FC = () => {
  const { navigate, cases, currentUser } = useCivic();
  const [lookupRef, setLookupRef] = useState('NGP-7F4K-2910');
  const [lookupError, setLookupError] = useState<string | null>(null);

  const handleLookup = (e: React.FormEvent) => {
    e.preventDefault();
    setLookupError(null);
    const cleaned = lookupRef.trim().toUpperCase();
    if (!cleaned) {
      setLookupError('Please enter a case reference ID (for example, NGP-7F4K-2910).');
      return;
    }

    if (!currentUser) {
      setLookupError(
        'Please sign in with the account that submitted this report to view its private timeline.'
      );
      return;
    }

    const found = cases.find((c) => c.refId.toUpperCase() === cleaned);
    const isStaff = currentUser.role !== 'citizen';
    if (!found || (!isStaff && found.citizenId !== currentUser.id)) {
      // PRD §10 Authorization: Deny access without revealing whether another citizen's reference ID exists
      setLookupError(
        'We could not open that reference ID from your current account. Reports are private to the submitting resident.'
      );
      return;
    }

    navigate('case-detail', { caseRef: found.refId });
  };

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
      <CitizenHeader />

      {/* Prominent Emergency Exclusion Banner */}
      <div className="bg-light-error-container border-b border-light-error">
        <div className="max-w-5xl mx-auto px-gutter-md sm:px-gutter-lg py-gutter-sm flex flex-wrap items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm">
            <span
              className="material-symbols-outlined text-title-md text-light-on-error-container shrink-0"
              aria-hidden="true"
            >
              emergency
            </span>
            <p className="font-body text-body-sm text-light-on-error-container">
              Not for emergencies. For fire, police, ambulance, or immediate life-safety hazards, call{' '}
              <strong className="font-semibold">112</strong> directly.
            </p>
          </div>
          <span className="font-label text-label-sm text-light-on-error-container tabular-nums">
            Pilot: Wards 09, 14, 18, 22
          </span>
        </div>
      </div>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-5xl mx-auto px-gutter-md sm:px-gutter-lg py-gutter-xl flex flex-col gap-gutter-xl">
        {/* Hero Section */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-center">
          <div className="lg:col-span-7 flex flex-col gap-gutter-md">
            <h1 className="font-display text-display-md-mobile sm:text-display-md text-light-on-surface text-balance">
              Report a neighbourhood issue and track its resolution.
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant text-pretty max-w-prose">
              Submit road, drainage, streetlight, or waste issues in Nagpur&apos;s pilot wards. Every
              accepted report receives a private reference ID, department owner, and transparent
              status updates.
            </p>
            <div className="flex flex-wrap items-center gap-gutter-sm pt-gutter-xs">
              <button
                type="button"
                onClick={() => navigate('report-issue')}
                className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg whitespace-nowrap hover:bg-light-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-colors duration-state-change ease-state-change"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  add_circle
                </span>
                <span>Report an issue</span>
              </button>

              <button
                type="button"
                onClick={() => navigate(currentUser ? 'citizen-dashboard' : 'auth')}
                className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant font-label text-label-lg whitespace-nowrap hover:bg-light-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-colors duration-state-change ease-state-change"
              >
                <span>Track my reports</span>
              </button>
            </div>
          </div>

          {/* Quick Reference Lookup Card */}
          <div className="lg:col-span-5">
            <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <h2 className="font-title text-title-md text-light-on-surface">
                  Already have a reference ID?
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Sign in to view your private case timeline and department updates.
                </p>
              </div>
              <form className="flex flex-col gap-gutter-sm" onSubmit={handleLookup}>
                <label
                  htmlFor="landing-ref-input"
                  className="font-label text-label-sm text-light-on-surface"
                >
                  Case reference ID
                </label>
                <input
                  id="landing-ref-input"
                  type="text"
                  value={lookupRef}
                  onChange={(e) => {
                    setLookupRef(e.target.value);
                    setLookupError(null);
                  }}
                  placeholder="e.g. NGP-7F4K-2910"
                  className="w-full px-gutter-sm py-gutter-sm rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-mono text-mono-sm focus:outline-none focus:ring-2 focus:ring-light-primary"
                />
                {lookupError && (
                  <p role="alert" className="font-body text-body-sm text-light-error">
                    {lookupError}
                  </p>
                )}
                {(() => {
                  if (!currentUser) return null;
                  const accessibleCases = (
                    currentUser.role === 'citizen'
                      ? cases.filter((c) => c.citizenId === currentUser.id)
                      : cases
                  ).slice(0, 2);
                  if (accessibleCases.length === 0) return null;
                  return (
                    <div className="flex flex-wrap items-center gap-gutter-xs">
                      <span className="font-body text-body-sm text-light-on-surface-variant">
                        Quick fill:
                      </span>
                      {accessibleCases.map((c) => (
                        <button
                          key={c.refId}
                          type="button"
                          onClick={() => {
                            setLookupRef(c.refId);
                            setLookupError(null);
                          }}
                          className="px-gutter-xs py-0.5 rounded border border-light-outline-variant bg-light-surface-container-low font-mono text-mono-sm text-light-primary hover:border-light-primary"
                        >
                          {c.refId}
                        </button>
                      ))}
                    </div>
                  );
                })()}
                <button
                  type="submit"
                  className="w-full px-gutter-md py-gutter-sm rounded bg-light-surface-container-high text-light-on-surface border border-light-outline-variant font-label text-label-lg hover:bg-light-surface-variant transition-colors duration-state-change ease-state-change"
                >
                  View case status
                </button>
              </form>
            </article>
          </div>
        </section>

        {/* Eligible Civic Categories */}
        <section className="flex flex-col gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <h2 className="font-headline text-headline-md text-light-on-surface">
              What you can report in this pilot
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Select a category to start a guided report with location pin or street landmark.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md items-stretch">
            {ISSUE_CATEGORIES.map((cat) => (
              <button
                key={cat.value}
                type="button"
                onClick={() => navigate('report-issue', { presetCategory: cat.value })}
                className="h-full text-left bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-md flex flex-col gap-gutter-sm hover:border-light-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-colors duration-state-change ease-state-change"
              >
                <span
                  className="material-symbols-outlined text-headline-md text-light-primary"
                  aria-hidden="true"
                >
                  {cat.icon}
                </span>
                <h3 className="font-title text-title-md text-light-on-surface">{cat.value}</h3>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  {cat.description}
                </p>
              </button>
            ))}
          </div>
        </section>

        {/* How It Works (3 Steps) */}
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md">
          <h2 className="font-headline text-headline-md text-light-on-surface">
            How your report is handled
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-lg">
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-primary">Step 1 · Submit</span>
              <h3 className="font-title text-title-md text-light-on-surface">
                Capture location &amp; photo
              </h3>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Receive a unique reference ID immediately upon server confirmation.
              </p>
            </div>
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-primary">Step 2 · Route</span>
              <h3 className="font-title text-title-md text-light-on-surface">
                Admin triage &amp; assignment
              </h3>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Municipal staff verify details and assign an accountable ward department.
              </p>
            </div>
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-primary">Step 3 · Resolve</span>
              <h3 className="font-title text-title-md text-light-on-surface">
                Verified field closure
              </h3>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                View field completion evidence and receive email updates in IST.
              </p>
            </div>
          </div>
        </section>
      </main>

      <Footer leftText="Nagpur Municipal Pilot · Reports are private to your account; no public complaint feed is exposed." />
    </div>
  );
};
