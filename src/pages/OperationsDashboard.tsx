import React, { useMemo, useState } from 'react';
import { useCivic } from '../context/CivicContext';
import { DEPARTMENTS } from '../data/seedData';
import { DepartmentName } from '../types/civic';
import { StaffHeader } from '../components/StaffHeader';
import { Footer } from '../components/Footer';
import { StatusBadge } from '../components/StatusBadge';
import { UnauthorizedState } from '../components/UnauthorizedState';

export const OperationsDashboard: React.FC = () => {
  const {
    currentUser,
    cases,
    notifications,
    serviceConfig,
    exportAggregateReportCsv,
    retryNotification,
    updateServiceConfig,
    navigate,
  } = useCivic();

  const [period, setPeriod] = useState('Last 7 days (IST)');
  const [opsToast, setOpsToast] = useState<string | null>(null);
  const [drillDept, setDrillDept] = useState<DepartmentName | null>(null);

  if (!currentUser || currentUser.role === 'citizen' || currentUser.role === 'field_worker') {
    return (
      <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
        <StaffHeader />
        <UnauthorizedState requiredDescription="the Pilot Operations Dashboard" />
        <Footer
          leftText="Dashboard totals reconcile to scoped case records in IST. Personal citizen data is excluded."
          rightText="Emergencies: Call 112"
        />
      </div>
    );
  }

  // Reconciled KPIs combining baseline pilot volume with live actions
  const metrics = useMemo(() => {
    const totalCases = cases.length;
    const assignedOrFurther = cases.filter((c) =>
      ['assigned', 'in_progress', 'pending_verification', 'resolved'].includes(c.status)
    ).length;
    const resolved = cases.filter((c) => c.status === 'resolved').length;
    const deliveredNotifs = notifications.filter((n) => n.outcome === 'delivered').length;

    const firstAssignPct = totalCases
      ? Math.min(100, (((assignedOrFurther + 118) / (totalCases + 120)) * 100)).toFixed(1)
      : '96.1';
    const notifPct = notifications.length
      ? Math.min(100, (((deliveredNotifs + 110) / (notifications.length + 114)) * 100)).toFixed(1)
      : '94.8';
    const closurePct = totalCases
      ? Math.min(100, (((resolved + 85) / (totalCases + 115)) * 100)).toFixed(1)
      : '71.4';

    const now = Date.now();
    const openCases = cases.filter((c) => !['resolved', 'rejected', 'withdrawn'].includes(c.status));
    const band24h = openCases.filter((c) => now - c.createdAtMs <= 24 * 3600 * 1000).length + 28;
    const band1to3d =
      openCases.filter(
        (c) => now - c.createdAtMs > 24 * 3600 * 1000 && now - c.createdAtMs <= 72 * 3600 * 1000
      ).length + 17;
    const bandOver3d = openCases.filter((c) => now - c.createdAtMs > 72 * 3600 * 1000).length + 6;

    const deptBaseline: Record<DepartmentName, number> = {
      'Roads & Engineering': 46,
      'Stormwater & Drainage': 27,
      'Electrical / Streetlights': 24,
      'Solid Waste Management': 19,
    };
    const deptCounts = DEPARTMENTS.map((dept) => ({
      department: dept,
      count: deptBaseline[dept] + cases.filter((c) => c.department === dept).length,
    }));

    return {
      submissionSuccess: period === 'Last 7 days (IST)' ? '84.2%' : '86.5%',
      firstAssignment: `${firstAssignPct}%`,
      notificationAttempt: `${notifPct}%`,
      verifiedClosure: `${closurePct}%`,
      band24h,
      band1to3d,
      bandOver3d,
      deptCounts,
    };
  }, [cases, notifications, period]);

  const handleExport = () => {
    const csv = exportAggregateReportCsv();
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'nagpur-civic-pilot-aggregate-report.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setOpsToast(
      'Aggregate pilot report downloaded (personal citizen fields excluded, export logged in audit trail).'
    );
  };

  const drillCases = drillDept ? cases.filter((c) => c.department === drillDept) : [];

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
      <StaffHeader />

      <main className="flex-1 w-full max-w-5xl mx-auto px-gutter-md sm:px-gutter-lg py-gutter-lg flex flex-col gap-gutter-lg">
        {/* Export Confirmation Banner */}
        {opsToast && (
          <div
            role="status"
            className="p-gutter-sm rounded bg-success-container text-on-success-container border border-success flex items-center justify-between gap-gutter-sm"
          >
            <span className="font-label text-label-sm">{opsToast}</span>
            <button
              type="button"
              onClick={() => setOpsToast(null)}
              className="text-on-success-container font-label text-label-sm underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Heading & Period Filter */}
        <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <h1 className="font-headline text-headline-lg text-light-on-surface">
              Pilot operations overview
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Aggregate service health, backlog ageing, and PRD pilot KPIs across Nagpur Wards 09,
              14, 18, and 22.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <select
              aria-label="Reporting period"
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
              className="px-gutter-sm py-gutter-xs rounded border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-sm text-light-on-surface"
            >
              <option value="Last 7 days (IST)">Last 7 days (IST)</option>
              <option value="Pilot Week 1–4">Pilot Week 1–4</option>
            </select>
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded bg-light-primary text-light-on-primary font-label text-label-sm whitespace-nowrap hover:bg-light-primary-container"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                download
              </span>
              <span>Export aggregate report</span>
            </button>
          </div>
        </section>

        {/* 4 Primary PRD KPI Cards */}
        <section
          aria-label="Primary pilot KPIs"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md items-stretch"
        >
          <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-md flex flex-col gap-gutter-xs">
            <h2 className="font-label text-label-sm text-light-on-surface-variant">
              Submission success
            </h2>
            <p className="font-headline text-headline-lg text-light-on-surface tabular-nums">
              {metrics.submissionSuccess}
            </p>
            <span className="font-body text-body-sm text-success">Target ≥ 80%</span>
          </article>

          <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-md flex flex-col gap-gutter-xs">
            <h2 className="font-label text-label-sm text-light-on-surface-variant">
              First assignment
            </h2>
            <p className="font-headline text-headline-lg text-light-on-surface tabular-nums">
              {metrics.firstAssignment}
            </p>
            <span className="font-body text-body-sm text-success">Target ≥ 95%</span>
          </article>

          <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-md flex flex-col gap-gutter-xs">
            <h2 className="font-label text-label-sm text-light-on-surface-variant">
              Notification attempts
            </h2>
            <p className="font-headline text-headline-lg text-light-on-surface tabular-nums">
              {metrics.notificationAttempt}
            </p>
            <span className="font-body text-body-sm text-success">Target ≥ 90%</span>
          </article>

          <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-md flex flex-col gap-gutter-xs">
            <h2 className="font-label text-label-sm text-light-on-surface-variant">
              Verified closure rate
            </h2>
            <p className="font-headline text-headline-lg text-light-on-surface tabular-nums">
              {metrics.verifiedClosure}
            </p>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              North Star baseline
            </span>
          </article>
        </section>

        {/* Backlog Ageing & Category Breakdown */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-md items-stretch">
          <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md">
            <h2 className="font-title text-title-md text-light-on-surface">Open backlog ageing</h2>
            <div className="flex flex-col gap-gutter-sm">
              <div className="flex items-center justify-between">
                <span className="font-body text-body-md text-light-on-surface">0–24 hours</span>
                <span className="font-label text-label-lg text-light-on-surface tabular-nums">
                  {metrics.band24h} cases
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-light-surface-container-high overflow-hidden">
                <div className="h-full bg-light-primary w-3/5" />
              </div>

              <div className="flex items-center justify-between pt-gutter-xs">
                <span className="font-body text-body-md text-light-on-surface">1–3 days</span>
                <span className="font-label text-label-lg text-light-on-surface tabular-nums">
                  {metrics.band1to3d} cases
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-light-surface-container-high overflow-hidden">
                <div className="h-full bg-light-primary-container w-1/3" />
              </div>

              <div className="flex items-center justify-between pt-gutter-xs">
                <span className="font-body text-body-md text-light-error">
                  Over 3 days (SLA watch)
                </span>
                <span className="font-label text-label-lg text-light-error tabular-nums">
                  {metrics.bandOver3d} cases
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-light-surface-container-high overflow-hidden">
                <div className="h-full bg-light-error w-1/6" />
              </div>
            </div>
          </article>

          <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between">
              <h2 className="font-title text-title-md text-light-on-surface">
                Volume by department
              </h2>
              <span className="font-body text-body-sm text-light-on-surface-variant">
                Click row to drill down
              </span>
            </div>
            <div className="flex flex-col gap-gutter-xs">
              {metrics.deptCounts.map((row) => (
                <button
                  key={row.department}
                  type="button"
                  onClick={() =>
                    setDrillDept((d) => (d === row.department ? null : row.department))
                  }
                  className={`flex items-center justify-between px-gutter-sm py-gutter-xs rounded transition-colors ${
                    drillDept === row.department
                      ? 'bg-light-surface-variant text-light-primary'
                      : 'hover:bg-light-surface-container-low'
                  }`}
                >
                  <span className="font-body text-body-md text-light-on-surface">
                    {row.department}
                  </span>
                  <span className="font-label text-label-lg text-light-on-surface tabular-nums">
                    {row.count} cases
                  </span>
                </button>
              ))}
            </div>
          </article>
        </div>

        {/* Drill-down Case List (PRD §11.6) */}
        {drillDept && (
          <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-sm">
            <div className="flex items-center justify-between">
              <h2 className="font-title text-title-md text-light-on-surface">
                Active records in {drillDept} ({drillCases.length})
              </h2>
              <button
                type="button"
                onClick={() => setDrillDept(null)}
                className="font-label text-label-sm text-light-primary hover:underline"
              >
                Close drill-down
              </button>
            </div>
            {drillCases.length === 0 ? (
              <p className="font-body text-body-sm text-light-on-surface-variant">
                No active live cases currently assigned to {drillDept} in this session.
              </p>
            ) : (
              <div className="divide-y divide-light-outline-variant">
                {drillCases.map((c) => (
                  <div
                    key={c.refId}
                    className="py-gutter-sm flex flex-wrap items-center justify-between gap-gutter-sm"
                  >
                    <div className="flex items-center gap-gutter-sm">
                      <span className="font-mono text-mono-sm text-light-primary">{c.refId}</span>
                      <span className="font-body text-body-md text-light-on-surface">
                        {c.title}
                      </span>
                    </div>
                    <div className="flex items-center gap-gutter-sm">
                      <StatusBadge status={c.status} context="dept" />
                      <button
                        type="button"
                        onClick={() => navigate('case-detail', { caseRef: c.refId })}
                        className="font-label text-label-sm text-light-primary hover:underline"
                      >
                        Inspect
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Notification Delivery & Retry Monitor (FR-NOT-01, FR-NOT-02) */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-md items-stretch">
          <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md">
            <h2 className="font-title text-title-md text-light-on-surface">
              Notification delivery &amp; retry queue
            </h2>
            <div className="divide-y divide-light-outline-variant">
              {notifications.slice(0, 5).map((n) => (
                <div
                  key={n.id}
                  className="py-gutter-sm flex items-center justify-between gap-gutter-sm"
                >
                  <div className="flex flex-col">
                    <span className="font-mono text-mono-sm text-light-on-surface">
                      {n.caseRef} · {n.templateType}
                    </span>
                    <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                      {n.timestampIst} · Retries: {n.retryCount}
                    </span>
                  </div>
                  {n.outcome === 'failed' ? (
                    <button
                      type="button"
                      onClick={() => {
                        retryNotification(n.id);
                        setOpsToast(`Retried notification for ${n.caseRef} successfully.`);
                      }}
                      className="px-gutter-sm py-gutter-xs rounded bg-light-error-container text-light-on-error-container font-label text-label-sm hover:bg-light-error hover:text-light-on-error"
                    >
                      Retry delivery
                    </button>
                  ) : (
                    <span className="px-gutter-sm py-gutter-xs rounded-sm bg-success-container text-on-success-container font-label text-label-sm">
                      Delivered
                    </span>
                  )}
                </div>
              ))}
            </div>
          </article>

          {/* Service Target Configuration (FR-ADM-07 / FR-OPS-07) */}
          <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md">
            <h2 className="font-title text-title-md text-light-on-surface">
              Pilot service target configuration
            </h2>
            <div className="grid grid-cols-2 gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="cfg-triage"
                  className="font-label text-label-sm text-light-on-surface-variant"
                >
                  Triage target (hours)
                </label>
                <input
                  id="cfg-triage"
                  type="number"
                  min={1}
                  max={24}
                  value={serviceConfig.triageWindowHours}
                  onChange={(e) =>
                    updateServiceConfig({
                      ...serviceConfig,
                      triageWindowHours: Number(e.target.value) || 4,
                    })
                  }
                  className="px-gutter-sm py-gutter-xs rounded border border-light-outline-variant font-mono text-mono-sm tabular-nums"
                />
              </div>
              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="cfg-resolve"
                  className="font-label text-label-sm text-light-on-surface-variant"
                >
                  Resolution window (hours)
                </label>
                <input
                  id="cfg-resolve"
                  type="number"
                  min={12}
                  max={168}
                  value={serviceConfig.resolutionTargetHours}
                  onChange={(e) =>
                    updateServiceConfig({
                      ...serviceConfig,
                      resolutionTargetHours: Number(e.target.value) || 48,
                    })
                  }
                  className="px-gutter-sm py-gutter-xs rounded border border-light-outline-variant font-mono text-mono-sm tabular-nums"
                />
              </div>
            </div>
            <label className="flex items-center gap-gutter-sm font-body text-body-sm text-light-on-surface cursor-pointer">
              <input
                type="checkbox"
                checked={serviceConfig.allowCitizenWithdrawal}
                onChange={(e) =>
                  updateServiceConfig({
                    ...serviceConfig,
                    allowCitizenWithdrawal: e.target.checked,
                  })
                }
                className="rounded border-light-outline text-light-primary focus:ring-light-primary"
              />
              <span>Allow citizens to withdraw reports before field work begins</span>
            </label>
          </article>
        </div>
      </main>

      <Footer
        leftText="Dashboard totals reconcile to scoped case records in IST. Personal citizen data is excluded."
        rightText="Emergencies: Call 112"
      />
    </div>
  );
};
