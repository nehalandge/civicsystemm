import React, { useMemo, useState } from 'react';
import { useCivic } from '../context/CivicContext';
import { DEPARTMENTS, DESIGN_IMAGES, FIELD_WORKERS } from '../data/seedData';
import { ComplaintCase, DepartmentName } from '../types/civic';
import { StaffHeader } from '../components/StaffHeader';
import { Footer } from '../components/Footer';
import { StatusBadge } from '../components/StatusBadge';
import { ResilientImage } from '../components/ResilientImage';
import { UnauthorizedState } from '../components/UnauthorizedState';

export const DepartmentQueue: React.FC = () => {
  const {
    currentUser,
    cases,
    navigate,
    assignFieldWorker,
    startFieldWork,
    submitFieldEvidence,
    verifyAndCloseCase,
    switchPersona,
  } = useCivic();

  const [selectedDept, setSelectedDept] = useState<DepartmentName>('Stormwater & Drainage');
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | 'unassigned' | 'in_progress' | 'pending_verification'>('all');
  const [detailRef, setDetailRef] = useState<string | null>(null);

  // Verification drawer state
  const [verifyRef, setVerifyRef] = useState<string | null>(null);
  const [closureNote, setClosureNote] = useState(
    'A new cast-iron stormwater grate has been installed and cemented flush with the road curb.'
  );
  const [verifyError, setVerifyError] = useState<string | null>(null);

  // Worker assignment modal state
  const [assignModalRef, setAssignModalRef] = useState<string | null>(null);
  const [chosenWorker, setChosenWorker] = useState<string>('Sneha Deshmukh');

  // Field worker evidence upload modal state
  const [evidenceModalRef, setEvidenceModalRef] = useState<string | null>(null);
  const [fieldNoteInput, setFieldNoteInput] = useState(
    'Cleared obstruction and installed verified replacement hardware.'
  );
  const [evidenceUrl, setEvidenceUrl] = useState(DESIGN_IMAGES.drainRepaired);
  const [evidenceFilename, setEvidenceFilename] = useState('nagpur_drain_repaired.jpg');

  if (!currentUser || currentUser.role === 'citizen') {
    return (
      <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
        <StaffHeader />
        <UnauthorizedState requiredDescription="the Municipal Department & Field Queue" />
        <Footer
          leftText="Department scope enforced server-side. Cross-department cases are restricted."
          rightText="Emergencies: Call 112"
        />
      </div>
    );
  }

  // Enforce department scope for Department Officers & Field Workers (FR-OPS-01, FR-SEC-01)
  const activeDeptScope: DepartmentName =
    currentUser.departmentScope || selectedDept;
  const isFieldWorkerView = currentUser.role === 'field_worker';

  const scopedCases = useMemo(() => {
    return cases.filter((c) => {
      if (isFieldWorkerView) {
        return c.assignedWorker === currentUser.name;
      }
      return c.department === activeDeptScope;
    });
  }, [cases, activeDeptScope, isFieldWorkerView, currentUser.name]);

  const unassignedCount = scopedCases.filter(
    (c) => !c.assignedWorker && c.status === 'assigned'
  ).length;
  const inProgressCount = scopedCases.filter((c) => c.status === 'in_progress').length;
  const pendingVerifyCount = scopedCases.filter((c) => c.status === 'pending_verification').length;

  const visibleCases = useMemo(() => {
    return scopedCases.filter((c) => {
      if (statusFilter === 'unassigned') return !c.assignedWorker && c.status === 'assigned';
      if (statusFilter === 'in_progress') return c.status === 'in_progress';
      if (statusFilter === 'pending_verification') return c.status === 'pending_verification';
      return true;
    });
  }, [scopedCases, statusFilter]);

  const eligibleWorkers = FIELD_WORKERS.filter((w) => w.department === activeDeptScope);
  const detailCase = cases.find((c) => c.refId === detailRef) || null;
  const verifyCase = cases.find((c) => c.refId === verifyRef) || null;
  const evidenceCase = cases.find((c) => c.refId === evidenceModalRef) || null;
  const assignCase = cases.find((c) => c.refId === assignModalRef) || null;

  const openVerifyDrawer = (c: ComplaintCase) => {
    setVerifyRef(c.refId);
    setClosureNote(
      c.fieldWorkerNote ||
        'A new cast-iron stormwater grate has been installed and cemented flush with the road curb.'
    );
    setVerifyError(null);
  };

  const handleCompleteVerification = (outcome: 'resolved' | 'returned') => {
    if (!verifyCase) return;
    const res = verifyAndCloseCase(verifyCase.refId, outcome, closureNote);
    if (!res.ok) {
      setVerifyError(res.error || 'Unable to update verification.');
      return;
    }
    setVerifyRef(null);
    setToastMsg(
      outcome === 'resolved'
        ? `Case ${verifyCase.refId} verified and closed. Resident notification queued.`
        : `Case ${verifyCase.refId} returned to field worker ${verifyCase.assignedWorker || 'crew'} for rework.`
    );
  };

  const handleConfirmAssignWorker = (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignCase) return;
    assignFieldWorker(assignCase.refId, chosenWorker);
    setAssignModalRef(null);
    setToastMsg(`Assigned ${assignCase.refId} to field worker ${chosenWorker} (audit logged).`);
  };

  const handleEvidenceFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setEvidenceUrl(reader.result);
        setEvidenceFilename(file.name);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmitFieldEvidence = (e: React.FormEvent) => {
    e.preventDefault();
    if (!evidenceCase) return;
    submitFieldEvidence(evidenceCase.refId, fieldNoteInput, evidenceUrl, evidenceFilename);
    setEvidenceModalRef(null);
    setToastMsg(
      `Completion evidence uploaded for ${evidenceCase.refId}. Queued for officer verification.`
    );
  };

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
      <StaffHeader />

      <main className="flex-1 w-full max-w-5xl mx-auto px-gutter-md sm:px-gutter-lg py-gutter-lg flex flex-col gap-gutter-lg">
        {/* Toast Feedback Banner */}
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

        {/* Heading & Department Scope */}
        <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <h1 className="font-headline text-headline-lg text-light-on-surface">
              {isFieldWorkerView
                ? `Field tasks — ${currentUser.name}`
                : `${activeDeptScope} queue`}
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant">
              {isFieldWorkerView
                ? 'View assigned field task details, record on-site progress, and upload completion evidence.'
                : 'Assign department cases to field workers, monitor ageing, and verify completion evidence before closure.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-sm">
            {!currentUser.departmentScope && (
              <select
                aria-label="Select department scope"
                value={selectedDept}
                onChange={(e) => setSelectedDept(e.target.value as DepartmentName)}
                className="px-gutter-sm py-gutter-xs rounded border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-sm"
              >
                {DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            )}

            <div className="flex items-center gap-gutter-xs p-1 rounded bg-light-surface-container-low border border-light-outline-variant">
              <button
                type="button"
                onClick={() => switchPersona('department_officer')}
                className={`px-gutter-sm py-1 rounded font-label text-label-sm whitespace-nowrap ${
                  !isFieldWorkerView
                    ? 'bg-light-surface-container-lowest text-light-primary border border-light-outline-variant'
                    : 'text-light-on-surface-variant'
                }`}
              >
                Officer view
              </button>
              <button
                type="button"
                onClick={() => switchPersona('field_worker')}
                className={`px-gutter-sm py-1 rounded font-label text-label-sm whitespace-nowrap ${
                  isFieldWorkerView
                    ? 'bg-light-surface-container-lowest text-light-primary border border-light-outline-variant'
                    : 'text-light-on-surface-variant'
                }`}
              >
                Field worker view
              </button>
            </div>
          </div>
        </section>

        {/* 3 Summary Counters */}
        <section
          aria-label="Department metrics"
          className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md items-stretch"
        >
          <button
            type="button"
            onClick={() =>
              setStatusFilter((f) => (f === 'unassigned' ? 'all' : 'unassigned'))
            }
            className={`text-left h-full bg-light-surface-container-lowest border rounded p-gutter-md flex flex-col gap-gutter-xs transition-colors ${
              statusFilter === 'unassigned' ? 'border-light-primary' : 'border-light-outline-variant'
            }`}
          >
            <header className="w-full flex items-center justify-between gap-gutter-sm">
              <h2 className="font-label text-label-sm text-light-on-surface-variant">
                Unassigned to worker
              </h2>
              <span
                className="material-symbols-outlined text-title-md text-light-primary"
                aria-hidden="true"
              >
                person_add
              </span>
            </header>
            <p className="font-headline text-headline-lg text-light-on-surface tabular-nums">
              {unassignedCount}
            </p>
          </button>

          <button
            type="button"
            onClick={() =>
              setStatusFilter((f) => (f === 'in_progress' ? 'all' : 'in_progress'))
            }
            className={`text-left h-full bg-light-surface-container-lowest border rounded p-gutter-md flex flex-col gap-gutter-xs transition-colors ${
              statusFilter === 'in_progress' ? 'border-light-primary' : 'border-light-outline-variant'
            }`}
          >
            <header className="w-full flex items-center justify-between gap-gutter-sm">
              <h2 className="font-label text-label-sm text-light-on-surface-variant">
                In field progress
              </h2>
              <span
                className="material-symbols-outlined text-title-md text-light-secondary"
                aria-hidden="true"
              >
                engineering
              </span>
            </header>
            <p className="font-headline text-headline-lg text-light-on-surface tabular-nums">
              {inProgressCount}
            </p>
          </button>

          <button
            type="button"
            onClick={() =>
              setStatusFilter((f) =>
                f === 'pending_verification' ? 'all' : 'pending_verification'
              )
            }
            className={`text-left h-full bg-light-surface-container-lowest border rounded p-gutter-md flex flex-col gap-gutter-xs transition-colors ${
              statusFilter === 'pending_verification'
                ? 'border-light-primary'
                : 'border-light-outline-variant'
            }`}
          >
            <header className="w-full flex items-center justify-between gap-gutter-sm">
              <h2 className="font-label text-label-sm text-light-on-surface-variant">
                Pending verification
              </h2>
              <span
                className="material-symbols-outlined text-title-md text-success"
                aria-hidden="true"
              >
                fact_check
              </span>
            </header>
            <p className="font-headline text-headline-lg text-light-on-surface tabular-nums">
              {pendingVerifyCount}
            </p>
          </button>
        </section>

        {/* Department Queue Table */}
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded overflow-hidden">
          {visibleCases.length === 0 ? (
            <div className="p-gutter-xl flex flex-col items-start gap-gutter-xs">
              <h3 className="font-title text-title-md text-light-on-surface">
                No cases in this view
              </h3>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                No cases match the selected department and status filter.
              </p>
              {statusFilter !== 'all' && (
                <button
                  type="button"
                  onClick={() => setStatusFilter('all')}
                  className="mt-gutter-xs px-gutter-sm py-gutter-xs rounded border border-light-outline-variant font-label text-label-sm"
                >
                  Show all scoped cases
                </button>
              )}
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
                      Case ref
                    </th>
                    <th
                      scope="col"
                      className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant"
                    >
                      Task &amp; location
                    </th>
                    <th
                      scope="col"
                      className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant whitespace-nowrap"
                    >
                      Field worker
                    </th>
                    <th
                      scope="col"
                      className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant whitespace-nowrap"
                    >
                      State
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
                  {visibleCases.map((c) => (
                    <tr
                      key={c.refId}
                      onClick={() => setDetailRef(c.refId)}
                      className="cursor-pointer hover:bg-light-surface-container-low transition-colors"
                    >
                      <td className="px-gutter-md py-gutter-sm whitespace-nowrap">
                        <span className="font-mono text-mono-sm text-light-primary">{c.refId}</span>
                      </td>
                      <td className="px-gutter-md py-gutter-sm">
                        <p className="font-label text-label-lg text-light-on-surface">{c.title}</p>
                        <p className="font-body text-body-sm text-light-on-surface-variant">
                          {c.wardShort} ·{' '}
                          {c.status === 'pending_verification'
                            ? 'Evidence uploaded'
                            : c.priority.split('—')[0].trim()}
                        </p>
                      </td>
                      <td className="px-gutter-md py-gutter-sm whitespace-nowrap">
                        <span
                          className={`font-body text-body-sm ${
                            c.assignedWorker
                              ? 'text-light-on-surface'
                              : 'text-light-on-surface-variant'
                          }`}
                        >
                          {c.assignedWorker || 'Unassigned'}
                        </span>
                      </td>
                      <td className="px-gutter-md py-gutter-sm whitespace-nowrap">
                        <StatusBadge status={c.status} context="dept" />
                      </td>
                      <td
                        className="px-gutter-md py-gutter-sm whitespace-nowrap text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-gutter-xs">
                          <button
                            type="button"
                            onClick={() => setDetailRef(c.refId)}
                            className="px-gutter-sm py-gutter-xs rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant font-label text-label-sm hover:bg-light-surface-container hover:text-light-on-surface"
                          >
                            Details
                          </button>
                          {isFieldWorkerView ? (
                            c.status === 'assigned' ? (
                              <button
                                type="button"
                                onClick={() => {
                                  startFieldWork(c.refId);
                                  setToastMsg(`Started field work on ${c.refId}.`);
                                }}
                                className="px-gutter-sm py-gutter-xs rounded bg-light-primary text-light-on-primary font-label text-label-sm hover:bg-light-primary-container"
                              >
                                Start work
                              </button>
                            ) : c.status === 'in_progress' ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setEvidenceModalRef(c.refId);
                                  setFieldNoteInput(
                                    'Cleared obstruction and installed verified replacement hardware.'
                                  );
                                }}
                                className="px-gutter-sm py-gutter-xs rounded bg-light-primary text-light-on-primary font-label text-label-sm hover:bg-light-primary-container"
                              >
                                Upload evidence
                              </button>
                            ) : (
                              <span className="font-body text-body-sm text-light-on-surface-variant px-gutter-xs">
                                {c.status === 'resolved' ? 'Closed' : 'Awaiting officer'}
                              </span>
                            )
                          ) : c.status === 'pending_verification' ? (
                            <button
                              type="button"
                              onClick={() => openVerifyDrawer(c)}
                              className="px-gutter-sm py-gutter-xs rounded bg-light-primary text-light-on-primary font-label text-label-sm hover:bg-light-primary-container"
                            >
                              Verify
                            </button>
                          ) : c.status === 'resolved' ? (
                            <span className="font-body text-body-sm text-success px-gutter-xs">
                              Verified
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setAssignModalRef(c.refId);
                                setChosenWorker(
                                  c.assignedWorker ||
                                    eligibleWorkers[1]?.name ||
                                    eligibleWorkers[0]?.name ||
                                    'Sneha Deshmukh'
                                );
                              }}
                              className="px-gutter-sm py-gutter-xs rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-label-sm hover:bg-light-surface-container"
                            >
                              {c.assignedWorker ? 'Reassign' : 'Assign worker'}
                            </button>
                          )}
                        </div>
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
        leftText="Department scope enforced server-side. Cross-department cases are restricted."
        rightText="Emergencies: Call 112"
      />

      {/* Assign Field Worker Modal */}
      {assignCase && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-light-on-surface/40 p-gutter-md">
          <form
            onSubmit={handleConfirmAssignWorker}
            role="dialog"
            aria-modal="true"
            className="w-full max-w-md bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md"
          >
            <div className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-sm">
              <div>
                <span className="font-mono text-mono-sm text-light-primary">{assignCase.refId}</span>
                <h2 className="font-title text-title-md text-light-on-surface">
                  Assign eligible field worker
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setAssignModalRef(null)}
                aria-label="Close modal"
                className="w-9 h-9 rounded border border-light-outline-variant inline-flex items-center justify-center"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  close
                </span>
              </button>
            </div>

            <div className="flex flex-col gap-gutter-sm">
              <label htmlFor="worker-select" className="font-label text-label-sm text-light-on-surface">
                Active workers in {activeDeptScope}
              </label>
              <div className="flex flex-col gap-gutter-xs">
                {(eligibleWorkers.length > 0 ? eligibleWorkers : FIELD_WORKERS).map((w) => {
                  const selected = chosenWorker === w.name;
                  return (
                    <button
                      key={w.name}
                      type="button"
                      onClick={() => setChosenWorker(w.name)}
                      className={`w-full px-gutter-sm py-gutter-sm rounded border text-left flex items-center justify-between gap-gutter-sm transition-colors ${
                        selected
                          ? 'border-light-primary bg-light-surface-container-low text-light-primary'
                          : 'border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low'
                      }`}
                    >
                      <span className="font-label text-label-sm">{w.name}</span>
                      <span className="font-body text-body-sm text-light-on-surface-variant">
                        {w.ward}
                      </span>
                    </button>
                  );
                })}
              </div>
              <select
                id="worker-select"
                value={chosenWorker}
                onChange={(e) => setChosenWorker(e.target.value)}
                className="sr-only"
                aria-hidden="true"
                tabIndex={-1}
              >
                {(eligibleWorkers.length > 0 ? eligibleWorkers : FIELD_WORKERS).map((w) => (
                  <option key={w.name} value={w.name}>
                    {w.name} ({w.ward})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex justify-end gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
              <button
                type="button"
                onClick={() => setAssignModalRef(null)}
                className="px-gutter-md py-gutter-xs rounded border border-light-outline-variant font-label text-label-sm"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-gutter-md py-gutter-xs rounded bg-light-primary text-light-on-primary font-label text-label-sm"
              >
                Confirm assignment
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Field Worker Upload Completion Evidence Modal (FR-OPS-05) */}
      {evidenceCase && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-light-on-surface/40 p-gutter-md">
          <form
            onSubmit={handleSubmitFieldEvidence}
            role="dialog"
            aria-modal="true"
            className="w-full max-w-md bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md"
          >
            <div className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-sm">
              <div>
                <span className="font-mono text-mono-sm text-light-primary">
                  {evidenceCase.refId}
                </span>
                <h2 className="font-title text-title-md text-light-on-surface">
                  Submit field completion evidence
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setEvidenceModalRef(null)}
                aria-label="Close evidence upload"
                className="w-9 h-9 rounded border border-light-outline-variant inline-flex items-center justify-center"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  close
                </span>
              </button>
            </div>

            <ResilientImage
              src={evidenceUrl}
              alt="Field completion photograph"
              className="w-full h-40 object-cover rounded border border-light-outline-variant"
            />

            <div className="flex items-center justify-between">
              <span className="font-body text-body-sm text-light-on-surface-variant">
                {evidenceFilename}
              </span>
              <label
                htmlFor="worker-evidence-file"
                className="cursor-pointer font-label text-label-sm text-light-primary hover:underline"
              >
                Choose another photo
              </label>
              <input
                id="worker-evidence-file"
                type="file"
                accept="image/jpeg,image/png"
                onChange={handleEvidenceFile}
                className="sr-only"
              />
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <label
                htmlFor="worker-note-input"
                className="font-label text-label-sm text-light-on-surface"
              >
                Field work summary *
              </label>
              <textarea
                id="worker-note-input"
                rows={2}
                required
                value={fieldNoteInput}
                onChange={(e) => setFieldNoteInput(e.target.value)}
                className="w-full px-gutter-sm py-gutter-sm rounded border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-md"
              />
            </div>

            <div className="flex justify-end gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
              <button
                type="button"
                onClick={() => setEvidenceModalRef(null)}
                className="px-gutter-md py-gutter-xs rounded border border-light-outline-variant font-label text-label-sm"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-gutter-md py-gutter-xs rounded bg-light-primary text-light-on-primary font-label text-label-sm"
              >
                Submit for verification
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Field Evidence Verification Drawer (Officer) */}
      {verifyCase && (
        <>
          <div
            className="fixed inset-0 z-40 bg-light-on-surface/40"
            onClick={() => setVerifyRef(null)}
          />
          <aside
            role="dialog"
            aria-modal="true"
            className="fixed inset-y-0 right-0 z-50 w-full max-w-md bg-light-surface-container-lowest border-l border-light-outline-variant flex flex-col overflow-y-auto p-gutter-lg gap-gutter-md"
          >
            <div className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-sm">
              <div>
                <span className="font-mono text-mono-sm text-light-primary">{verifyCase.refId}</span>
                <h2 className="font-title text-title-md text-light-on-surface">
                  {verifyCase.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setVerifyRef(null)}
                aria-label="Close verification drawer"
                className="w-9 h-9 rounded border border-light-outline-variant inline-flex items-center justify-center shrink-0"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  close
                </span>
              </button>
            </div>

            <ResilientImage
              src={verifyCase.resolutionAttachment?.url}
              alt="Repaired stormwater drain grate field evidence"
              className="w-full h-44 object-cover rounded border border-light-outline-variant"
            />
            <p className="font-body text-body-md text-light-on-surface">
              Field note from{' '}
              <strong className="font-semibold">
                {verifyCase.assignedWorker || 'Field crew'}
              </strong>
              : {verifyCase.fieldWorkerNote || 'Work completed on site.'}
            </p>
            <div className="flex flex-col gap-gutter-xs">
              <label
                htmlFor="closure-note"
                className="font-label text-label-sm text-light-on-surface"
              >
                Citizen-visible closure explanation
              </label>
              <textarea
                id="closure-note"
                rows={2}
                value={closureNote}
                onChange={(e) => setClosureNote(e.target.value)}
                className="w-full px-gutter-sm py-gutter-sm rounded border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-md"
              />
            </div>

            {verifyError && (
              <p role="alert" className="font-body text-body-sm text-light-error">
                {verifyError}
              </p>
            )}

            <div className="flex items-center justify-end gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant mt-auto">
              <button
                type="button"
                onClick={() => handleCompleteVerification('returned')}
                className="px-gutter-md py-gutter-sm rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-label-sm hover:bg-light-surface-container"
              >
                Return to worker
              </button>
              <button
                type="button"
                onClick={() => handleCompleteVerification('resolved')}
                className="px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-sm hover:bg-light-primary-container"
              >
                Verify &amp; close case
              </button>
            </div>
          </aside>
        </>
      )}
      {/* Task Details & Location Drawer (PRD FR-OPS-03: minimum task details & location, no unrelated citizen PII) */}
      {detailCase && (
        <>
          <div
            className="fixed inset-0 z-40 bg-light-on-surface/40"
            onClick={() => setDetailRef(null)}
            aria-hidden="true"
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Field task details and location"
            className="fixed inset-y-0 right-0 z-50 w-full max-w-md bg-light-surface-container-lowest border-l border-light-outline-variant flex flex-col overflow-y-auto p-gutter-lg gap-gutter-md"
          >
            <div className="flex items-start justify-between gap-gutter-sm border-b border-light-outline-variant pb-gutter-sm">
              <div className="flex flex-col gap-gutter-xs">
                <div className="flex flex-wrap items-center gap-gutter-sm">
                  <span className="font-mono text-mono-sm text-light-primary">{detailCase.refId}</span>
                  {!isFieldWorkerView && (
                    <button
                      type="button"
                      onClick={() => navigate('case-detail', { caseRef: detailCase.refId })}
                      className="font-label text-label-sm text-light-primary hover:underline"
                    >
                      View timeline
                    </button>
                  )}
                </div>
                <h2 className="font-title text-title-md text-light-on-surface">{detailCase.title}</h2>
              </div>
              <button
                type="button"
                onClick={() => setDetailRef(null)}
                aria-label="Close task details"
                className="w-9 h-9 rounded border border-light-outline-variant inline-flex items-center justify-center shrink-0"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  close
                </span>
              </button>
            </div>

            <div className="flex items-center justify-between gap-gutter-sm">
              <StatusBadge status={detailCase.status} context="dept" />
              <span className="font-body text-body-sm text-light-on-surface-variant">
                {detailCase.priority}
              </span>
            </div>

            <ResilientImage
              src={detailCase.submissionAttachment?.url}
              alt={detailCase.submissionAttachment?.caption || 'Reported issue location'}
              className="w-full h-44 object-cover rounded border border-light-outline-variant"
            />

            <div className="p-gutter-sm rounded bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-on-surface">
                Site location &amp; coordinates
              </span>
              <span className="font-body text-body-sm text-light-on-surface">
                {detailCase.wardShort} · {detailCase.address}
              </span>
              <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                {detailCase.coordinates}
              </span>
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-on-surface">
                Issue description
              </span>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                {detailCase.description}
              </p>
            </div>

            {detailCase.fieldWorkerNote && (
              <div className="p-gutter-sm rounded bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface">
                  Latest field note
                </span>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  {detailCase.fieldWorkerNote}
                </p>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant mt-auto">
              <button
                type="button"
                onClick={() => setDetailRef(null)}
                className="px-gutter-md py-gutter-xs rounded border border-light-outline-variant font-label text-label-sm"
              >
                Close
              </button>
              {isFieldWorkerView ? (
                detailCase.status === 'assigned' ? (
                  <button
                    type="button"
                    onClick={() => {
                      startFieldWork(detailCase.refId);
                      setToastMsg(`Started field work on ${detailCase.refId}.`);
                      setDetailRef(null);
                    }}
                    className="px-gutter-md py-gutter-xs rounded bg-light-primary text-light-on-primary font-label text-label-sm hover:bg-light-primary-container"
                  >
                    Start work
                  </button>
                ) : detailCase.status === 'in_progress' ? (
                  <button
                    type="button"
                    onClick={() => {
                      setDetailRef(null);
                      setEvidenceModalRef(detailCase.refId);
                      setFieldNoteInput(
                        'Cleared obstruction and installed verified replacement hardware.'
                      );
                    }}
                    className="px-gutter-md py-gutter-xs rounded bg-light-primary text-light-on-primary font-label text-label-sm hover:bg-light-primary-container"
                  >
                    Upload evidence
                  </button>
                ) : null
              ) : detailCase.status === 'pending_verification' ? (
                <button
                  type="button"
                  onClick={() => {
                    setDetailRef(null);
                    openVerifyDrawer(detailCase);
                  }}
                  className="px-gutter-md py-gutter-xs rounded bg-light-primary text-light-on-primary font-label text-label-sm hover:bg-light-primary-container"
                >
                  Verify &amp; close
                </button>
              ) : detailCase.status !== 'resolved' ? (
                <button
                  type="button"
                  onClick={() => {
                    setDetailRef(null);
                    setAssignModalRef(detailCase.refId);
                    setChosenWorker(
                      detailCase.assignedWorker ||
                        eligibleWorkers[1]?.name ||
                        eligibleWorkers[0]?.name ||
                        'Sneha Deshmukh'
                    );
                  }}
                  className="px-gutter-md py-gutter-xs rounded bg-light-primary text-light-on-primary font-label text-label-sm hover:bg-light-primary-container"
                >
                  {detailCase.assignedWorker ? 'Reassign worker' : 'Assign worker'}
                </button>
              ) : null}
            </div>
          </aside>
        </>
      )}
    </div>
  );
};
