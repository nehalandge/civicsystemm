import React, { useMemo, useState } from 'react';
import { useCivic } from '../context/CivicContext';
import { StaffHeader } from '../components/StaffHeader';
import { Footer } from '../components/Footer';
import { UnauthorizedState } from '../components/UnauthorizedState';

export const AuditLogViewer: React.FC = () => {
  const { currentUser, auditEvents } = useCivic();
  const [searchQuery, setSearchQuery] = useState('');
  const [actionFilter, setActionFilter] = useState('all');

  if (!currentUser || currentUser.role === 'citizen' || currentUser.role === 'field_worker') {
    return (
      <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
        <StaffHeader />
        <UnauthorizedState requiredDescription="the Immutable Audit Trail" />
        <Footer
          leftText="Audit records are immutable and retained per municipal governance policy."
          rightText="Emergencies: Call 112"
        />
      </div>
    );
  }

  const actionTypes = useMemo(() => {
    const set = new Set(auditEvents.map((e) => e.action));
    return Array.from(set);
  }, [auditEvents]);

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return auditEvents.filter((ev) => {
      const matchAct = actionFilter === 'all' || ev.action === actionFilter;
      const blob =
        `${ev.action} ${ev.actorName} ${ev.actorRoleLabel} ${ev.objectRef} ${ev.changeSummary} ${ev.reason || ''} ${ev.correlationId}`.toLowerCase();
      const matchQ = !q || blob.includes(q);
      return matchAct && matchQ;
    });
  }, [auditEvents, searchQuery, actionFilter]);

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
      <StaffHeader />

      <main className="flex-1 w-full max-w-5xl mx-auto px-gutter-md sm:px-gutter-lg py-gutter-lg flex flex-col gap-gutter-lg">
        <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <h1 className="font-headline text-headline-lg text-light-on-surface">
              Append-only audit trail
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Read-only record of authentication, role changes, assignments, duplicate decisions,
              and case lifecycle transitions.
            </p>
          </div>
          <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
            {filteredEvents.length} records
          </span>
        </section>

        {/* Search Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-gutter-sm">
          <div className="sm:col-span-8 relative">
            <span
              className="material-symbols-outlined text-title-md text-light-outline absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            >
              search
            </span>
            <label htmlFor="audit-search" className="sr-only">
              Search audit events
            </label>
            <input
              id="audit-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter by actor, action (e.g. CASE_ASSIGNED), or reference ID..."
              className="w-full pl-9 pr-gutter-md py-gutter-sm rounded border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-md focus:outline-none focus:ring-2 focus:ring-light-primary"
            />
          </div>
          <div className="sm:col-span-4">
            <label htmlFor="audit-action-filter" className="sr-only">
              Filter by action type
            </label>
            <select
              id="audit-action-filter"
              value={actionFilter}
              onChange={(e) => setActionFilter(e.target.value)}
              className="w-full px-gutter-sm py-gutter-sm rounded border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-md focus:outline-none focus:ring-2 focus:ring-light-primary"
            >
              <option value="all">All action types</option>
              {actionTypes.map((act) => (
                <option key={act} value={act}>
                  {act}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Audit Table */}
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded overflow-hidden">
          {filteredEvents.length === 0 ? (
            <div className="p-gutter-xl flex flex-col items-start gap-gutter-xs">
              <h2 className="font-title text-title-md text-light-on-surface">
                No audit events match this filter
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Adjust your search term or action type filter to view historical entries.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                  <tr>
                    <th
                      scope="col"
                      className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant whitespace-nowrap"
                    >
                      Timestamp (IST)
                    </th>
                    <th
                      scope="col"
                      className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant whitespace-nowrap"
                    >
                      Action
                    </th>
                    <th
                      scope="col"
                      className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant whitespace-nowrap"
                    >
                      Actor &amp; role
                    </th>
                    <th
                      scope="col"
                      className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant whitespace-nowrap"
                    >
                      Object
                    </th>
                    <th
                      scope="col"
                      className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant"
                    >
                      Change &amp; reason
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant">
                  {filteredEvents.map((ev) => (
                    <tr key={ev.id} className="hover:bg-light-surface-container-low">
                      <td className="px-gutter-md py-gutter-sm whitespace-nowrap tabular-nums">
                        <span className="font-body text-body-sm text-light-on-surface-variant">
                          {ev.timestampShortIst}
                        </span>
                      </td>
                      <td className="px-gutter-md py-gutter-sm whitespace-nowrap">
                        <span className="font-mono text-mono-sm text-light-primary">
                          {ev.action}
                        </span>
                      </td>
                      <td className="px-gutter-md py-gutter-sm whitespace-nowrap">
                        <span className="font-body text-body-sm text-light-on-surface">
                          {ev.actorName} ({ev.actorRoleLabel})
                        </span>
                      </td>
                      <td className="px-gutter-md py-gutter-sm whitespace-nowrap">
                        <span className="font-mono text-mono-sm text-light-on-surface">
                          {ev.objectRef}
                        </span>
                      </td>
                      <td className="px-gutter-md py-gutter-sm">
                        <p className="font-body text-body-sm text-light-on-surface-variant">
                          {ev.changeSummary}
                          {ev.reason ? ` · Reason: ${ev.reason}` : ''}
                        </p>
                        <span className="font-mono text-[11px] text-light-outline">
                          {ev.correlationId}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>

      <Footer
        leftText="Audit records are immutable and retained per municipal governance policy."
        rightText="Emergencies: Call 112"
      />
    </div>
  );
};
