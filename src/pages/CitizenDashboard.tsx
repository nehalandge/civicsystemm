import React, { useMemo, useState } from 'react';
import { useCivic } from '../context/CivicContext';
import { CitizenHeader } from '../components/CitizenHeader';
import { Footer } from '../components/Footer';
import { StatusBadge } from '../components/StatusBadge';
import { UnauthorizedState } from '../components/UnauthorizedState';

type CitizenTabFilter = 'all' | 'active' | 'resolved';

export const CitizenDashboard: React.FC = () => {
  const { currentUser, cases, navigate } = useCivic();
  const [filterTab, setFilterTab] = useState<CitizenTabFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  if (!currentUser) {
    return (
      <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
        <CitizenHeader />
        <UnauthorizedState requiredDescription="your private civic report history (please sign in)" />
        <Footer leftText="Nagpur Municipal Pilot · Reports are private to your account; no public complaint feed is exposed." />
      </div>
    );
  }

  const myCases = useMemo(
    () => cases.filter((c) => c.citizenId === currentUser.id),
    [cases, currentUser.id]
  );

  const activeCases = myCases.filter(
    (c) => !['resolved', 'rejected', 'withdrawn'].includes(c.status)
  );
  const resolvedCases = myCases.filter((c) => c.status === 'resolved');

  const filteredCases = useMemo(() => {
    return myCases.filter((c) => {
      const matchesTab =
        filterTab === 'all' ||
        (filterTab === 'active' && !['resolved', 'rejected', 'withdrawn'].includes(c.status)) ||
        (filterTab === 'resolved' && c.status === 'resolved');
      const q = searchQuery.trim().toLowerCase();
      const matchesQuery =
        !q ||
        c.refId.toLowerCase().includes(q) ||
        c.title.toLowerCase().includes(q) ||
        c.wardShort.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q);
      return matchesTab && matchesQuery;
    });
  }, [myCases, filterTab, searchQuery]);

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
      <CitizenHeader />

      <main className="flex-1 w-full max-w-5xl mx-auto px-gutter-md sm:px-gutter-lg py-gutter-lg flex flex-col gap-gutter-lg">
        {/* Heading & Primary Action */}
        <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <h1 className="font-headline text-headline-lg text-light-on-surface">
              My civic reports
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Only reports submitted from your verified account appear here.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('report-issue')}
            className="shrink-0 whitespace-nowrap self-start sm:self-auto inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-colors duration-state-change ease-state-change"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              add
            </span>
            <span>Report an issue</span>
          </button>
        </section>

        {/* 3 Summary Counters */}
        <section aria-label="My report summary" className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md items-stretch">
          <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-md flex flex-col gap-gutter-xs">
            <header className="flex items-center justify-between gap-gutter-sm">
              <h2 className="font-label text-label-sm text-light-on-surface-variant">
                Active cases
              </h2>
              <span
                className="material-symbols-outlined text-title-md text-light-primary"
                aria-hidden="true"
              >
                pending_actions
              </span>
            </header>
            <p className="font-headline text-headline-lg text-light-on-surface tabular-nums">
              {activeCases.length}
            </p>
          </article>

          <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-md flex flex-col gap-gutter-xs">
            <header className="flex items-center justify-between gap-gutter-sm">
              <h2 className="font-label text-label-sm text-light-on-surface-variant">Resolved</h2>
              <span
                className="material-symbols-outlined text-title-md text-success"
                aria-hidden="true"
              >
                check_circle
              </span>
            </header>
            <p className="font-headline text-headline-lg text-light-on-surface tabular-nums">
              {resolvedCases.length}
            </p>
          </article>

          <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-md flex flex-col gap-gutter-xs">
            <header className="flex items-center justify-between gap-gutter-sm">
              <h2 className="font-label text-label-sm text-light-on-surface-variant">
                Email notifications
              </h2>
              <span
                className="material-symbols-outlined text-title-md text-light-primary"
                aria-hidden="true"
              >
                mail
              </span>
            </header>
            <p className="font-body text-body-md text-light-on-surface">
              {currentUser.emailNotificationsEnabled
                ? 'Enabled for status changes'
                : 'Paused in profile preferences'}
            </p>
          </article>
        </section>

        {/* Filter Tabs & Search */}
        <div className="flex flex-col gap-gutter-md">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm border-b border-light-outline-variant">
            <div
              role="tablist"
              aria-label="Filter my reports"
              className="flex items-center gap-gutter-xs overflow-x-auto"
            >
              <button
                type="button"
                role="tab"
                aria-selected={filterTab === 'all'}
                onClick={() => setFilterTab('all')}
                className={`px-gutter-md py-gutter-sm border-b-2 font-label text-label-lg whitespace-nowrap ${
                  filterTab === 'all'
                    ? 'border-light-primary text-light-primary'
                    : 'border-transparent text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                All reports ({myCases.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={filterTab === 'active'}
                onClick={() => setFilterTab('active')}
                className={`px-gutter-md py-gutter-sm border-b-2 font-label text-label-lg whitespace-nowrap ${
                  filterTab === 'active'
                    ? 'border-light-primary text-light-primary'
                    : 'border-transparent text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                In progress ({activeCases.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={filterTab === 'resolved'}
                onClick={() => setFilterTab('resolved')}
                className={`px-gutter-md py-gutter-sm border-b-2 font-label text-label-lg whitespace-nowrap ${
                  filterTab === 'resolved'
                    ? 'border-light-primary text-light-primary'
                    : 'border-transparent text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                Resolved ({resolvedCases.length})
              </button>
            </div>

            <div className="relative pb-gutter-xs sm:pb-0 sm:w-64">
              <span
                className="material-symbols-outlined text-title-md text-light-outline absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              >
                search
              </span>
              <label htmlFor="citizen-search" className="sr-only">
                Search my reports
              </label>
              <input
                id="citizen-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search ref ID or title..."
                className="w-full pl-8 pr-gutter-sm py-gutter-xs rounded border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-sm focus:outline-none focus:ring-2 focus:ring-light-primary"
              />
            </div>
          </div>

          {/* Case Cards List or Empty State */}
          {filteredCases.length === 0 ? (
            <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-xl flex flex-col items-start gap-gutter-sm">
              <h3 className="font-title text-title-md text-light-on-surface">
                No reports match this view
              </h3>
              <p className="font-body text-body-md text-light-on-surface-variant">
                {myCases.length === 0
                  ? 'You have not submitted any civic reports from this account yet.'
                  : 'Try switching tabs or clearing your search filter to see your reports.'}
              </p>
              <button
                type="button"
                onClick={() =>
                  myCases.length === 0
                    ? navigate('report-issue')
                    : (setFilterTab('all'), setSearchQuery(''))
                }
                className="px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-sm hover:bg-light-primary-container"
              >
                {myCases.length === 0 ? 'Report an issue' : 'Show all reports'}
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-gutter-sm">
              {filteredCases.map((item) => (
                <button
                  key={item.refId}
                  type="button"
                  onClick={() => navigate('case-detail', { caseRef: item.refId })}
                  className="text-left bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-md flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md hover:border-light-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-colors duration-state-change ease-state-change"
                >
                  <div className="flex flex-col gap-gutter-xs">
                    <div className="flex flex-wrap items-center gap-gutter-sm">
                      <span className="font-mono text-mono-sm text-light-primary">
                        {item.refId}
                      </span>
                      <StatusBadge status={item.status} context="citizen" />
                    </div>
                    <h3 className="font-title text-title-md text-light-on-surface">{item.title}</h3>
                    <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                      {item.category === 'Stormwater & Drainage' ? 'Drainage' : item.category} ·{' '}
                      {item.wardShort} ·{' '}
                      {item.status === 'resolved'
                        ? `Closed ${item.updatedAtIst}`
                        : item.status === 'submitted' || item.status === 'under_triage'
                        ? `Submitted ${item.submittedAtIst}`
                        : `Updated ${item.updatedAtIst}`}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-gutter-xs text-light-primary font-label text-label-sm shrink-0 whitespace-nowrap">
                    <span>{item.status === 'resolved' ? 'View evidence' : 'View timeline'}</span>
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      chevron_right
                    </span>
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </main>

      <Footer leftText="Nagpur Municipal Pilot · Reports are private to your account; no public complaint feed is exposed." />
    </div>
  );
};
