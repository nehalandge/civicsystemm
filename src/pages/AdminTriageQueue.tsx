import React, { useMemo, useState } from 'react';
import { useCivic } from '../context/CivicContext';
import { DEPARTMENTS, ISSUE_CATEGORIES, PILOT_WARDS } from '../data/seedData';
import { ComplaintCase, DepartmentName, OperationalPriority } from '../types/civic';
import { StaffHeader } from '../components/StaffHeader';
import { Footer } from '../components/Footer';
import { StatusBadge } from '../components/StatusBadge';
import { ResilientImage } from '../components/ResilientImage';
import { UnauthorizedState } from '../components/UnauthorizedState';

type QueueTab = 'intake' | 'duplicates' | 'info' | 'assigned';

export const AdminTriageQueue: React.FC = () => {
  const {
    currentUser,
    cases,
    navigate,
    resolveDuplicate,
    triageAssign,
    triageRequestInfo,
    triageReject,
    reopenCase,
  } = useCivic();

  const [activeTab, setActiveTab] = useState<QueueTab>('intake');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState('all');
  const [filterWard, setFilterWard] = useState('all');
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [page, setPage] = useState(1);

  const [drawerRef, setDrawerRef] = useState<string | null>(null);
  const [assignDept, setAssignDept] = useState<DepartmentName>('Stormwater & Drainage');
  const [assignPriority, setAssignPriority] =
    useState<OperationalPriority>('High — safety hazard');
  const [internalNote, setInternalNote] = useState('');
  const [citizenUpdate, setCitizenUpdate] = useState('');
  const [drawerError, setDrawerError] = useState<string | null>(null);

  if (!currentUser || currentUser.role === 'citizen' || currentUser.role === 'field_worker') {
    return (
      <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
        <StaffHeader />
        <UnauthorizedState requiredDescription="the Municipal Admin Intake Queue" />
        <Footer
          leftText="Non-emergency civic intake only. Life-safety emergencies must be directed to 112."
          rightText="All triage decisions are logged with actor ID and IST timestamp."
        />
      </div>
    );
  }

  const intakeCases = useMemo(
    () => cases.filter((c) => c.status === 'submitted' || c.status === 'under_triage'),
    [cases]
  );
  const duplicateCases = useMemo(
    () =>
      cases.filter(
        (c) =>
          c.duplicateSuggestion &&
          c.duplicateSuggestion.decision === 'pending' &&
          c.status !== 'rejected' &&
          c.status !== 'withdrawn'
      ),
    [cases]
  );
  const infoCases = useMemo(() => cases.filter((c) => c.status === 'info_requested'), [cases]);
  const assignedCases = useMemo(
    () =>
      cases.filter((c) =>
        ['assigned', 'in_progress', 'pending_verification', 'resolved'].includes(c.status)
      ),
    [cases]
  );

  const tabBaseList: ComplaintCase[] = useMemo(() => {
    switch (activeTab) {
      case 'duplicates':
        return duplicateCases;
      case 'info':
        return infoCases;
      case 'assigned':
        return assignedCases;
      case 'intake':
      default:
        // Include pending verification NGP-7F4K-2910 if still pending duplicate, or show all intake + pending duplicate review
        return cases.filter(
          (c) =>
            c.status === 'submitted' ||
            c.status === 'under_triage' ||
            c.duplicateSuggestion?.decision === 'pending'
        );
    }
  }, [activeTab, cases, duplicateCases, infoCases, assignedCases]);

  const filteredList = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tabBaseList.filter((c) => {
      const textBlob =
        `${c.refId} ${c.title} ${c.category} ${c.wardShort} ${c.address}`.toLowerCase();
      const matchQ = !q || textBlob.includes(q);
      const matchCat =
        filterCategory === 'all' ||
        c.category === filterCategory ||
        c.category.toLowerCase().includes(filterCategory.toLowerCase());
      const matchWard = filterWard === 'all' || c.ward.startsWith(filterWard);
      return matchQ && matchCat && matchWard;
    });
  }, [tabBaseList, searchQuery, filterCategory, filterWard]);

  const drawerCase = cases.find((c) => c.refId === drawerRef) || null;
  const canMutateTriage = currentUser.role === 'admin' || currentUser.role === 'operations_lead';

  const openDrawer = (c: ComplaintCase) => {
    setDrawerRef(c.refId);
    const matchedCat = ISSUE_CATEGORIES.find((cat) => cat.value === c.category);
    setAssignDept(c.department || matchedCat?.defaultDepartment || 'Stormwater & Drainage');
    setAssignPriority(c.priority || 'Normal — standard queue');
    setInternalNote('');
    setCitizenUpdate('');
    setDrawerError(null);
  };

  const closeDrawer = () => {
    setDrawerRef(null);
    setDrawerError(null);
  };

  const handleResolveDuplicate = (outcome: 'linked' | 'unrelated') => {
    if (!drawerCase) return;
    resolveDuplicate(drawerCase.refId, outcome);
    setToastMsg(
      outcome === 'linked'
        ? `Linked ${drawerCase.refId} to canonical case ${drawerCase.duplicateSuggestion?.canonicalRef} (audit logged).`
        : `Marked duplicate suggestion on ${drawerCase.refId} as unrelated.`
    );
  };

  const handleAssign = () => {
    if (!drawerCase) return;
    triageAssign(drawerCase.refId, assignDept, assignPriority, internalNote, citizenUpdate);
    closeDrawer();
    setToastMsg(`Assigned ${drawerCase.refId} to ${assignDept}. Citizen email queued.`);
  };

  const handleRequestInfo = () => {
    if (!drawerCase) return;
    const res = triageRequestInfo(drawerCase.refId, citizenUpdate, internalNote);
    if (!res.ok) {
      setDrawerError(res.error || 'Citizen-visible update is required.');
      return;
    }
    closeDrawer();
    setToastMsg(`Requested additional information from resident for ${drawerCase.refId}.`);
  };

  const handleReject = () => {
    if (!drawerCase) return;
    const res = triageReject(drawerCase.refId, citizenUpdate, internalNote);
    if (!res.ok) {
      setDrawerError(res.error || 'Citizen-visible explanation is required.');
      return;
    }
    closeDrawer();
    setToastMsg(`Rejected ${drawerCase.refId} with citizen-visible reason (audit logged).`);
  };

  const handleReopen = () => {
    if (!drawerCase) return;
    const res = reopenCase(drawerCase.refId, citizenUpdate || internalNote);
    if (!res.ok) {
      setDrawerError(res.error || 'Mandatory reason required to reopen case.');
      return;
    }
    closeDrawer();
    setToastMsg(`Reopened ${drawerCase.refId} for review (audit logged).`);
  };

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
      <StaffHeader />

      <main className="flex-1 w-full max-w-5xl mx-auto px-gutter-md sm:px-gutter-lg py-gutter-lg flex flex-col gap-gutter-lg">
        {/* Action Feedback Toast */}
        {toastMsg && (
          <div
            role="status"
            className="p-gutter-sm rounded bg-success-container text-on-success-container border border-success flex items-center justify-between gap-gutter-sm"
          >
            <span className="font-label text-label-sm">{toastMsg}</span>
            <button
              type="button"
              onClick={() => setToastMsg(null)}
              className="text-on-success-container font-label text-label-sm underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Page Heading & Scope Context */}
        <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <h1 className="font-headline text-headline-lg text-light-on-surface text-balance">
              Admin intake queue
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant text-pretty max-w-prose">
              Validate incoming resident reports, review proximity duplicate suggestions, and route
              actionable cases to Nagpur ward departments.
            </p>
          </div>
          <div className="flex items-center gap-gutter-sm">
            <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
              Pilot scope: Wards 09, 14, 18, 22
            </span>
          </div>
        </section>

        {/* 3 Summary Counters */}
        <section
          aria-label="Queue summary metrics"
          className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md items-stretch"
        >
          <button
            type="button"
            onClick={() => {
              setActiveTab('intake');
              setPage(1);
            }}
            className={`text-left h-full bg-light-surface-container-lowest border rounded p-gutter-md flex flex-col gap-gutter-xs transition-colors hover:border-light-primary ${
              activeTab === 'intake' ? 'border-light-primary' : 'border-light-outline-variant'
            }`}
          >
            <header className="w-full flex items-center justify-between gap-gutter-sm">
              <h2 className="font-label text-label-sm text-light-on-surface-variant">
                Unassigned intake
              </h2>
              <span
                className="material-symbols-outlined text-title-md text-light-primary"
                aria-hidden="true"
              >
                inbox
              </span>
            </header>
            <div className="flex items-baseline gap-gutter-sm">
              <p className="font-headline text-headline-lg text-light-on-surface tabular-nums">
                {intakeCases.length}
              </p>
              <span className="font-body text-body-sm text-light-on-surface-variant">
                across 4 pilot wards
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('duplicates');
              setPage(1);
            }}
            className={`text-left h-full bg-light-surface-container-lowest border rounded p-gutter-md flex flex-col gap-gutter-xs transition-colors hover:border-light-primary ${
              activeTab === 'duplicates' ? 'border-light-primary' : 'border-light-outline-variant'
            }`}
          >
            <header className="w-full flex items-center justify-between gap-gutter-sm">
              <h2 className="font-label text-label-sm text-light-on-surface-variant">
                Duplicate alerts
              </h2>
              <span
                className="material-symbols-outlined text-title-md text-light-secondary"
                aria-hidden="true"
              >
                content_copy
              </span>
            </header>
            <div className="flex items-baseline gap-gutter-sm">
              <p className="font-headline text-headline-lg text-light-on-surface tabular-nums">
                {duplicateCases.length}
              </p>
              <span className="font-body text-body-sm text-light-on-surface-variant">
                awaiting human decision
              </span>
            </div>
          </button>

          <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-md flex flex-col gap-gutter-xs">
            <header className="flex items-center justify-between gap-gutter-sm">
              <h2 className="font-label text-label-sm text-light-on-surface-variant">
                Median first review
              </h2>
              <span
                className="material-symbols-outlined text-title-md text-light-primary"
                aria-hidden="true"
              >
                schedule
              </span>
            </header>
            <div className="flex items-baseline gap-gutter-sm">
              <p className="font-headline text-headline-lg text-light-on-surface tabular-nums">
                2h 15m
              </p>
              <span className="font-body text-body-sm text-light-on-surface-variant">
                target under 4h
              </span>
            </div>
          </article>
        </section>

        {/* Tabbed Queue & Filters */}
        <section aria-label="Triage queue list" className="flex flex-col gap-gutter-md">
          <div
            role="tablist"
            aria-label="Queue status tabs"
            className="flex items-center gap-gutter-xs border-b border-light-outline-variant overflow-x-auto"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'intake'}
              onClick={() => {
                setActiveTab('intake');
                setPage(1);
              }}
              className={`px-gutter-md py-gutter-sm border-b-2 font-label text-label-lg whitespace-nowrap transition-colors duration-state-change ease-state-change ${
                activeTab === 'intake'
                  ? 'border-light-primary text-light-primary'
                  : 'border-transparent text-light-on-surface-variant hover:text-light-on-surface'
              }`}
            >
              Needs triage ({intakeCases.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'duplicates'}
              onClick={() => {
                setActiveTab('duplicates');
                setPage(1);
              }}
              className={`px-gutter-md py-gutter-sm border-b-2 font-label text-label-lg whitespace-nowrap transition-colors duration-state-change ease-state-change ${
                activeTab === 'duplicates'
                  ? 'border-light-primary text-light-primary'
                  : 'border-transparent text-light-on-surface-variant hover:text-light-on-surface'
              }`}
            >
              Duplicate alerts ({duplicateCases.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'info'}
              onClick={() => {
                setActiveTab('info');
                setPage(1);
              }}
              className={`px-gutter-md py-gutter-sm border-b-2 font-label text-label-lg whitespace-nowrap transition-colors duration-state-change ease-state-change ${
                activeTab === 'info'
                  ? 'border-light-primary text-light-primary'
                  : 'border-transparent text-light-on-surface-variant hover:text-light-on-surface'
              }`}
            >
              Info requested ({infoCases.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'assigned'}
              onClick={() => {
                setActiveTab('assigned');
                setPage(1);
              }}
              className={`px-gutter-md py-gutter-sm border-b-2 font-label text-label-lg whitespace-nowrap transition-colors duration-state-change ease-state-change ${
                activeTab === 'assigned'
                  ? 'border-light-primary text-light-primary'
                  : 'border-transparent text-light-on-surface-variant hover:text-light-on-surface'
              }`}
            >
              Assigned ({assignedCases.length})
            </button>
          </div>

          {/* Search & Filter Bar */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-gutter-sm items-center">
            <div className="sm:col-span-6 relative">
              <span
                className="material-symbols-outlined text-title-md text-light-outline absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              >
                search
              </span>
              <label htmlFor="queue-search" className="sr-only">
                Search by reference ID or keyword
              </label>
              <input
                id="queue-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search reference ID (e.g. NGP-7F4K) or street..."
                className="w-full pl-9 pr-gutter-md py-gutter-sm rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface placeholder:text-light-outline font-body text-body-md focus:outline-none focus:ring-2 focus:ring-light-primary focus:border-light-primary"
              />
            </div>
            <div className="sm:col-span-3">
              <label htmlFor="filter-category" className="sr-only">
                Filter by category
              </label>
              <select
                id="filter-category"
                value={filterCategory}
                onChange={(e) => setFilterCategory(e.target.value)}
                className="w-full px-gutter-sm py-gutter-sm rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-body-md focus:outline-none focus:ring-2 focus:ring-light-primary focus:border-light-primary"
              >
                <option value="all">All categories</option>
                {ISSUE_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.value}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-3">
              <label htmlFor="filter-ward" className="sr-only">
                Filter by ward
              </label>
              <select
                id="filter-ward"
                value={filterWard}
                onChange={(e) => setFilterWard(e.target.value)}
                className="w-full px-gutter-sm py-gutter-sm rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-body-md focus:outline-none focus:ring-2 focus:ring-light-primary focus:border-light-primary"
              >
                <option value="all">All pilot wards</option>
                {PILOT_WARDS.map((w) => (
                  <option key={w.short} value={w.short}>
                    {w.value}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {activeTab === 'duplicates' && (
            <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-md flex flex-col gap-gutter-xs">
              <h2 className="font-title text-title-md text-light-on-surface">
                {duplicateCases.length} duplicate suggestions awaiting review
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Duplicate matching is advisory only. Confirming a link preserves the resident&apos;s
                reference ID and attaches it to the canonical case.
              </p>
            </div>
          )}

          {/* Table */}
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded overflow-hidden">
            {filteredList.length === 0 ? (
              <div className="p-gutter-xl flex flex-col items-start gap-gutter-xs">
                <h3 className="font-title text-title-md text-light-on-surface">
                  No cases match the active filter
                </h3>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Selected tab or filters returned 0 records. Reset filters to view other cases.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setFilterCategory('all');
                    setFilterWard('all');
                  }}
                  className="mt-gutter-xs px-gutter-sm py-gutter-xs rounded border border-light-outline-variant font-label text-label-sm hover:bg-light-surface-container-low"
                >
                  Clear filters
                </button>
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                      <tr>
                        <th
                          scope="col"
                          className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant whitespace-nowrap"
                        >
                          Case ref
                        </th>
                        <th
                          scope="col"
                          className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant"
                        >
                          Issue &amp; ward
                        </th>
                        <th
                          scope="col"
                          className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant whitespace-nowrap"
                        >
                          Status
                        </th>
                        <th
                          scope="col"
                          className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant whitespace-nowrap"
                        >
                          Submitted (IST)
                        </th>
                        <th
                          scope="col"
                          className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant text-right whitespace-nowrap"
                        >
                          Action
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-light-outline-variant">
                      {filteredList.map((c) => (
                        <tr
                          key={c.refId}
                          onClick={() => openDrawer(c)}
                          className="cursor-pointer hover:bg-light-surface-container-low transition-colors duration-state-change ease-state-change"
                        >
                          <td className="px-gutter-md py-gutter-sm whitespace-nowrap">
                            <span className="font-mono text-mono-sm text-light-primary">
                              {c.refId}
                            </span>
                          </td>
                          <td className="px-gutter-md py-gutter-sm">
                            <p className="font-label text-label-lg text-light-on-surface">
                              {c.title}
                            </p>
                            <p className="font-body text-body-sm text-light-on-surface-variant">
                              {c.category === 'Stormwater & Drainage' ? 'Drainage' : c.category} ·{' '}
                              {c.wardShort}
                            </p>
                          </td>
                          <td className="px-gutter-md py-gutter-sm whitespace-nowrap">
                            <StatusBadge
                              status={c.status}
                              hasDuplicate={c.duplicateSuggestion?.decision === 'pending'}
                              overSla={c.overSla}
                              context="staff"
                            />
                          </td>
                          <td className="px-gutter-md py-gutter-sm whitespace-nowrap tabular-nums">
                            <span className="font-body text-body-sm text-light-on-surface-variant">
                              {c.submittedShortIst}
                            </span>
                          </td>
                          <td className="px-gutter-md py-gutter-sm whitespace-nowrap text-right">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                openDrawer(c);
                              }}
                              className="px-gutter-sm py-gutter-xs rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-label-sm hover:bg-light-surface-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-colors duration-state-change ease-state-change"
                            >
                              Triage
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="px-gutter-md py-gutter-sm bg-light-surface-container-low border-t border-light-outline-variant flex flex-wrap items-center justify-between gap-gutter-sm">
                  <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                    Showing {filteredList.length} of {tabBaseList.length} cases (page {page})
                  </span>
                  <div className="flex items-center gap-gutter-xs">
                    <button
                      type="button"
                      onClick={() => {
                        setPage(1);
                        setToastMsg('Viewing page 1 of intake queue.');
                      }}
                      className="px-gutter-sm py-gutter-xs rounded border border-light-outline-variant bg-light-surface-container text-light-on-surface-variant font-label text-label-sm hover:bg-light-surface-container-high"
                    >
                      Previous
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setToastMsg('All matching intake cases are currently displayed.');
                      }}
                      className="px-gutter-sm py-gutter-xs rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-label-sm hover:bg-light-surface-container"
                    >
                      Next
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </section>
      </main>

      <Footer
        leftText="Non-emergency civic intake only. Life-safety emergencies must be directed to 112."
        rightText="All triage decisions are logged with actor ID and IST timestamp."
      />

      {/* Slide-over Case Inspection & Assignment Drawer */}
      {drawerCase && (
        <>
          <div
            className="fixed inset-0 z-40 bg-light-on-surface/40"
            onClick={closeDrawer}
            aria-hidden="true"
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-labelledby="drawer-case-ref"
            className="fixed inset-y-0 right-0 z-50 w-full max-w-lg bg-light-surface-container-lowest border-l border-light-outline-variant flex flex-col overflow-y-auto"
          >
            <div className="sticky top-0 z-10 bg-light-surface-container-lowest border-b border-light-outline-variant px-gutter-lg py-gutter-md flex items-center justify-between gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <div className="flex flex-wrap items-center gap-gutter-sm">
                  <span id="drawer-case-ref" className="font-mono text-mono-sm text-light-primary">
                    {drawerCase.refId}
                  </span>
                  <button
                    type="button"
                    onClick={() => navigate('case-detail', { caseRef: drawerCase.refId })}
                    className="font-label text-label-sm text-light-primary hover:underline whitespace-nowrap"
                  >
                    View citizen timeline
                  </button>
                </div>
                <h2 className="font-title text-title-md text-light-on-surface">
                  {drawerCase.title}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close triage drawer"
                onClick={closeDrawer}
                className="inline-flex items-center justify-center w-9 h-9 rounded bg-light-surface-container-lowest text-light-on-surface-variant border border-light-outline-variant hover:bg-light-surface-container-low hover:text-light-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-colors duration-state-change ease-state-change shrink-0"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  close
                </span>
              </button>
            </div>

            <div className="p-gutter-lg flex flex-col gap-gutter-lg flex-1">
              <div className="flex flex-col gap-gutter-sm">
                <ResilientImage
                  src={drawerCase.submissionAttachment?.url}
                  alt={drawerCase.submissionAttachment?.caption || 'Citizen-submitted photograph'}
                  className="w-full h-48 object-cover rounded border border-light-outline-variant"
                />
                <div className="flex flex-wrap items-center justify-between gap-gutter-xs text-light-on-surface-variant">
                  <span className="font-body text-body-sm">
                    {drawerCase.category} · {drawerCase.wardShort}
                  </span>
                  <span className="font-body text-body-sm tabular-nums">
                    {drawerCase.submittedAtIst}
                  </span>
                </div>
                <p className="font-body text-body-sm text-light-on-surface">
                  {drawerCase.description}
                </p>
                <div className="p-gutter-sm rounded bg-light-surface-container-low border border-light-outline-variant flex items-center gap-gutter-sm">
                  <span
                    className="material-symbols-outlined text-title-md text-light-primary shrink-0"
                    aria-hidden="true"
                  >
                    location_on
                  </span>
                  <span className="font-body text-body-sm text-light-on-surface">
                    {drawerCase.coordinates} · {drawerCase.address}
                  </span>
                </div>
              </div>

              {/* Advisory Duplicate Card */}
              {drawerCase.duplicateSuggestion?.decision === 'pending' && (
                <article className="bg-warning-container/40 border border-light-secondary rounded p-gutter-md flex flex-col gap-gutter-sm">
                  <header>
                    <h3 className="font-title text-title-md text-light-on-surface">
                      Potential duplicate detected
                    </h3>
                    <p className="font-body text-body-sm text-light-on-surface-variant">
                      {drawerCase.duplicateSuggestion.matchPercent}% proximity match within{' '}
                      {drawerCase.duplicateSuggestion.distanceMeters}m ·{' '}
                      {drawerCase.wardShort.split(' ')[0]} {drawerCase.wardShort.split(' ')[1]}
                    </p>
                  </header>
                  <p className="font-body text-body-md text-light-on-surface">
                    Canonical case{' '}
                    <span className="font-mono text-mono-sm text-light-primary">
                      {drawerCase.duplicateSuggestion.canonicalRef}
                    </span>{' '}
                    ({drawerCase.duplicateSuggestion.canonicalSummary},{' '}
                    {drawerCase.duplicateSuggestion.canonicalDepartment}).
                  </p>
                  {canMutateTriage && (
                    <footer className="flex flex-wrap items-center gap-gutter-sm pt-gutter-xs">
                      <button
                        type="button"
                        onClick={() => handleResolveDuplicate('linked')}
                        className="px-gutter-md py-gutter-xs rounded bg-light-primary text-light-on-primary font-label text-label-sm hover:bg-light-primary-container"
                      >
                        Link duplicate
                      </button>
                      <button
                        type="button"
                        onClick={() => handleResolveDuplicate('unrelated')}
                        className="px-gutter-md py-gutter-xs rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant font-label text-label-sm hover:bg-light-surface-container"
                      >
                        Mark unrelated
                      </button>
                    </footer>
                  )}
                </article>
              )}

              {/* Existing Internal Notes (Staff-only) */}
              {drawerCase.internalNotes.length > 0 && (
                <div className="p-gutter-sm rounded bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    Prior internal staff notes (hidden from citizen)
                  </span>
                  {drawerCase.internalNotes.map((n) => (
                    <p key={n.id} className="font-body text-body-sm text-light-on-surface">
                      <strong className="font-medium">{n.authorName}:</strong> {n.note}
                    </p>
                  ))}
                </div>
              )}

              {/* Triage Controls */}
              {canMutateTriage ? (
                <form className="flex flex-col gap-gutter-md" onSubmit={(e) => e.preventDefault()}>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                    <div className="flex flex-col gap-gutter-xs">
                      <label
                        htmlFor="assign-department"
                        className="font-label text-label-sm text-light-on-surface"
                      >
                        Target department
                      </label>
                      <select
                        id="assign-department"
                        value={assignDept}
                        onChange={(e) => setAssignDept(e.target.value as DepartmentName)}
                        className="w-full px-gutter-sm py-gutter-sm rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-body-md focus:outline-none focus:ring-2 focus:ring-light-primary"
                      >
                        {DEPARTMENTS.map((d) => (
                          <option key={d} value={d}>
                            {d}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="flex flex-col gap-gutter-xs">
                      <label
                        htmlFor="assign-priority"
                        className="font-label text-label-sm text-light-on-surface"
                      >
                        Operational priority
                      </label>
                      <select
                        id="assign-priority"
                        value={assignPriority}
                        onChange={(e) => setAssignPriority(e.target.value as OperationalPriority)}
                        className="w-full px-gutter-sm py-gutter-sm rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-body-md focus:outline-none focus:ring-2 focus:ring-light-primary"
                      >
                        <option value="High — safety hazard">High — safety hazard</option>
                        <option value="Normal — standard queue">Normal — standard queue</option>
                        <option value="Low — minor maintenance">Low — minor maintenance</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex flex-col gap-gutter-xs">
                    <label
                      htmlFor="internal-note"
                      className="font-label text-label-sm text-light-on-surface"
                    >
                      Internal staff note (hidden from citizen)
                    </label>
                    <textarea
                      id="internal-note"
                      rows={2}
                      value={internalNote}
                      onChange={(e) => setInternalNote(e.target.value)}
                      placeholder="Add routing context or ward boundary verification..."
                      className="w-full px-gutter-sm py-gutter-sm rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface placeholder:text-light-outline font-body text-body-md focus:outline-none focus:ring-2 focus:ring-light-primary"
                    />
                  </div>

                  <div className="flex flex-col gap-gutter-xs">
                    <div className="flex flex-wrap items-center justify-between gap-gutter-xs">
                      <label
                        htmlFor="citizen-update"
                        className="font-label text-label-sm text-light-on-surface"
                      >
                        Citizen-visible update (required for reject, info request, or reopen)
                      </label>
                    </div>
                    <div className="flex flex-wrap items-center gap-gutter-xs">
                      {[
                        {
                          label: 'Dispatched to ward crew',
                          text: `Validated and routed to ${assignDept} for ward inspection.`,
                        },
                        {
                          label: 'Clarify landmark',
                          text: 'Please confirm the nearest shop, pole number, or cross-street landmark so our field crew can locate the exact spot.',
                        },
                        {
                          label: 'Outside pilot scope',
                          text: 'This location or request falls outside the current Nagpur pilot wards and eligible categories.',
                        },
                      ].map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => {
                            setCitizenUpdate(preset.text);
                            setDrawerError(null);
                          }}
                          className="px-gutter-sm py-1 rounded border border-light-outline-variant bg-light-surface-container-low text-light-on-surface font-label text-label-sm hover:border-light-primary hover:text-light-primary whitespace-nowrap"
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                    <textarea
                      id="citizen-update"
                      rows={2}
                      value={citizenUpdate}
                      onChange={(e) => setCitizenUpdate(e.target.value)}
                      placeholder="Plain-language explanation sent to the resident..."
                      className="w-full px-gutter-sm py-gutter-sm rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface placeholder:text-light-outline font-body text-body-md focus:outline-none focus:ring-2 focus:ring-light-primary"
                    />
                  </div>

                  {drawerError && (
                    <p role="alert" className="font-body text-body-sm text-light-error">
                      {drawerError}
                    </p>
                  )}

                  {drawerCase.status === 'resolved' ? (
                    <div className="flex justify-end pt-gutter-sm border-t border-light-outline-variant">
                      <button
                        type="button"
                        onClick={handleReopen}
                        className="px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container"
                      >
                        Reopen resolved case
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
                      <div className="flex items-center gap-gutter-sm">
                        <button
                          type="button"
                          onClick={handleRequestInfo}
                          className="inline-flex items-center justify-center px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant font-label text-label-lg hover:bg-light-surface-container-low"
                        >
                          Request info
                        </button>
                        <button
                          type="button"
                          onClick={handleReject}
                          className="inline-flex items-center justify-center px-gutter-md py-gutter-sm rounded bg-light-error-container text-light-on-error-container border border-light-error font-label text-label-lg hover:bg-light-error hover:text-light-on-error"
                        >
                          Reject
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={handleAssign}
                        className="inline-flex items-center justify-center px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container"
                      >
                        Assign department
                      </button>
                    </div>
                  )}
                </form>
              ) : (
                <p className="font-body text-body-sm text-light-on-surface-variant border-t border-light-outline-variant pt-gutter-sm">
                  Read-only inspection mode for {currentUser.role}. Switch to Triage Admin to
                  modify routing or status.
                </p>
              )}
            </div>
          </aside>
        </>
      )}
    </div>
  );
};
