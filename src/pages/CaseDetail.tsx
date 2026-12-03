import React, { useState } from 'react';
import { useCivic } from '../context/CivicContext';
import { CitizenHeader } from '../components/CitizenHeader';
import { Footer } from '../components/Footer';
import { StatusBadge } from '../components/StatusBadge';
import { ResilientImage } from '../components/ResilientImage';
import { UnauthorizedState } from '../components/UnauthorizedState';

export const CaseDetail: React.FC = () => {
  const {
    selectedCaseRef,
    cases,
    notifications,
    currentUser,
    serviceConfig,
    navigate,
    provideCitizenInfo,
    withdrawComplaint,
    submitCitizenFeedback,
  } = useCivic();

  const [copied, setCopied] = useState(false);
  const [clarificationText, setClarificationText] = useState('');
  const [clarificationError, setClarificationError] = useState<string | null>(null);
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [withdrawReason, setWithdrawReason] = useState('');
  const [withdrawError, setWithdrawError] = useState<string | null>(null);
  const [feedbackComment, setFeedbackComment] = useState('');

  const item = cases.find((c) => c.refId === selectedCaseRef) || cases[0];

  const isAuthorized =
    Boolean(currentUser) &&
    Boolean(item) &&
    (currentUser!.role !== 'citizen' || item.citizenId === currentUser!.id);

  if (!isAuthorized || !item) {
    return (
      <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
        <CitizenHeader />
        <UnauthorizedState requiredDescription="this case record" />
        <Footer leftText="Nagpur Municipal Pilot · Internal staff notes are hidden from citizen timelines." />
      </div>
    );
  }

  const caseNotifs = notifications.filter((n) => n.caseRef === item.refId);
  const canWithdraw =
    serviceConfig.allowCitizenWithdrawal &&
    currentUser?.role === 'citizen' &&
    ['submitted', 'under_triage', 'info_requested', 'assigned'].includes(item.status);

  const handleCopy = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(item.refId).catch(() => {});
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleClarificationSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setClarificationError(null);
    const res = provideCitizenInfo(item.refId, clarificationText);
    if (!res.ok) {
      setClarificationError(res.error || 'Please enter details.');
      return;
    }
    setClarificationText('');
  };

  const handleWithdrawSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setWithdrawError(null);
    const res = withdrawComplaint(item.refId, withdrawReason);
    if (!res.ok) {
      setWithdrawError(res.error || 'Unable to withdraw case.');
      return;
    }
    setWithdrawOpen(false);
    setWithdrawReason('');
  };

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
      <CitizenHeader />

      <main className="flex-1 w-full max-w-5xl mx-auto px-gutter-md sm:px-gutter-lg py-gutter-lg flex flex-col gap-gutter-lg">
        {/* Contextual Back Link & Case Title */}
        <div className="flex flex-col gap-gutter-sm">
          <button
            type="button"
            onClick={() => navigate('citizen-dashboard')}
            className="inline-flex items-center gap-gutter-xs text-light-primary hover:underline font-label text-label-sm self-start"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              arrow_back
            </span>
            <span>Back to my reports</span>
          </button>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm">
            <div className="flex flex-col gap-gutter-xs">
              <div className="flex flex-wrap items-center gap-gutter-sm">
                <span className="font-mono text-mono-sm text-light-primary">{item.refId}</span>
                <StatusBadge status={item.status} context="citizen" />
                {item.duplicateSuggestion?.decision === 'linked' && (
                  <span className="font-body text-body-sm text-light-on-surface-variant">
                    Linked to canonical {item.duplicateSuggestion.canonicalRef}
                  </span>
                )}
              </div>
              <h1 className="font-headline text-headline-lg text-light-on-surface">{item.title}</h1>
              <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                {item.category} · {item.wardShort} · Submitted {item.submittedAtIst}
              </p>
            </div>

            <div className="flex items-center gap-gutter-sm self-start sm:self-auto">
              {canWithdraw && (
                <button
                  type="button"
                  onClick={() => setWithdrawOpen((w) => !w)}
                  className="shrink-0 whitespace-nowrap px-gutter-md py-gutter-xs rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant font-label text-label-sm hover:bg-light-surface-container"
                >
                  Withdraw report
                </button>
              )}
              <button
                type="button"
                onClick={handleCopy}
                className="shrink-0 whitespace-nowrap px-gutter-md py-gutter-xs rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-label-sm hover:bg-light-surface-container"
              >
                {copied ? 'Copied!' : 'Copy reference ID'}
              </button>
            </div>
          </div>
        </div>

        {/* Info Requested Prompt for Citizen (FR-ADM-02) */}
        {item.status === 'info_requested' && (
          <section className="bg-warning-container/40 border border-light-secondary rounded p-gutter-md flex flex-col gap-gutter-sm">
            <h2 className="font-title text-title-md text-light-on-surface">
              Additional details requested by municipal triage
            </h2>
            <p className="font-body text-body-sm text-light-on-surface">
              {item.statusHistory[0]?.explanation}
            </p>
            <form onSubmit={handleClarificationSubmit} className="flex flex-col gap-gutter-sm">
              <label htmlFor="citizen-clarify" className="sr-only">
                Provide clarification
              </label>
              <textarea
                id="citizen-clarify"
                rows={2}
                value={clarificationText}
                onChange={(e) => setClarificationText(e.target.value)}
                placeholder="Enter nearest landmark, street number, or additional description..."
                className="w-full px-gutter-sm py-gutter-sm rounded border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-md focus:outline-none focus:ring-2 focus:ring-light-primary"
              />
              {clarificationError && (
                <p role="alert" className="font-body text-body-sm text-light-error">
                  {clarificationError}
                </p>
              )}
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="px-gutter-md py-gutter-xs rounded bg-light-primary text-light-on-primary font-label text-label-sm hover:bg-light-primary-container"
                >
                  Submit clarification
                </button>
              </div>
            </form>
          </section>
        )}

        {/* Citizen Withdrawal Panel (FR-CASE-09) */}
        {withdrawOpen && (
          <form
            onSubmit={handleWithdrawSubmit}
            className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-md flex flex-col gap-gutter-sm"
          >
            <h2 className="font-title text-title-md text-light-on-surface">
              Confirm report withdrawal
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Reports can only be withdrawn before field work begins. Please record a short reason.
            </p>
            <input
              type="text"
              value={withdrawReason}
              onChange={(e) => setWithdrawReason(e.target.value)}
              placeholder="e.g. Issue already cleared by ward crew / submitted in error"
              className="w-full px-gutter-sm py-gutter-sm rounded border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-md"
            />
            {withdrawError && (
              <p role="alert" className="font-body text-body-sm text-light-error">
                {withdrawError}
              </p>
            )}
            <div className="flex items-center justify-end gap-gutter-sm">
              <button
                type="button"
                onClick={() => setWithdrawOpen(false)}
                className="px-gutter-md py-gutter-xs rounded border border-light-outline-variant font-label text-label-sm"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-gutter-md py-gutter-xs rounded bg-light-error text-light-on-error font-label text-label-sm"
              >
                Confirm withdraw
              </button>
            </div>
          </form>
        )}

        {/* 2-Column Detail Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
          {/* Left: Chronological Status Timeline */}
          <section
            aria-label="Status timeline"
            className="lg:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md"
          >
            <h2 className="font-title text-title-md text-light-on-surface">Status history</h2>

            <ol className="flex flex-col gap-gutter-md border-l-2 border-light-outline-variant pl-gutter-md">
              {item.statusHistory.map((ev) => (
                <li key={ev.id} className="flex flex-col gap-gutter-xs">
                  <div className="flex flex-wrap items-center justify-between gap-gutter-xs">
                    <span
                      className={`font-label text-label-lg ${
                        ev.isSuccessHighlight ? 'text-success' : 'text-light-on-surface'
                      }`}
                    >
                      {ev.statusLabel}
                    </span>
                    <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                      {ev.timestampIst}
                    </span>
                  </div>
                  <p
                    className={`font-body text-body-md ${
                      ev.isSuccessHighlight
                        ? 'text-light-on-surface'
                        : 'text-light-on-surface-variant'
                    }`}
                  >
                    {ev.explanation}
                  </p>
                </li>
              ))}
            </ol>

            {/* Post-resolution citizen feedback (PRD §20.2 P1) */}
            {item.status === 'resolved' && currentUser?.role === 'citizen' && (
              <div className="pt-gutter-md border-t border-light-outline-variant flex flex-col gap-gutter-sm">
                <h3 className="font-title text-title-md text-light-on-surface">
                  Closure feedback
                </h3>
                {item.citizenFeedbackRating ? (
                  <p className="font-body text-body-sm text-success">
                    Thank you. Feedback recorded:{' '}
                    {item.citizenFeedbackRating === 'helpful'
                      ? 'Issue resolved satisfactorily'
                      : 'Needs follow-up'}
                    {item.citizenFeedbackComment ? ` — "${item.citizenFeedbackComment}"` : ''}
                  </p>
                ) : (
                  <div className="flex flex-col gap-gutter-sm">
                    <input
                      type="text"
                      value={feedbackComment}
                      onChange={(e) => setFeedbackComment(e.target.value)}
                      placeholder="Optional note on repair quality..."
                      className="w-full px-gutter-sm py-gutter-xs rounded border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-sm"
                    />
                    <div className="flex flex-wrap items-center gap-gutter-sm">
                      <button
                        type="button"
                        onClick={() =>
                          submitCitizenFeedback(item.refId, 'helpful', feedbackComment)
                        }
                        className="px-gutter-sm py-gutter-xs rounded bg-success-container text-on-success-container font-label text-label-sm"
                      >
                        Confirm resolved satisfactorily
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          submitCitizenFeedback(item.refId, 'needs_followup', feedbackComment)
                        }
                        className="px-gutter-sm py-gutter-xs rounded border border-light-outline-variant font-label text-label-sm text-light-on-surface"
                      >
                        Report follow-up needed
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Right: Before / After Evidence & Location */}
          <aside className="lg:col-span-5 flex flex-col gap-gutter-md">
            <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-md flex flex-col gap-gutter-sm">
              <h2 className="font-title text-title-md text-light-on-surface">
                Resolution evidence
              </h2>
              {item.resolutionAttachment ? (
                <>
                  <ResilientImage
                    src={item.resolutionAttachment.url}
                    alt={item.resolutionAttachment.caption || 'Resolution evidence photograph'}
                    className="w-full h-44 object-cover rounded border border-light-outline-variant"
                  />
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    {item.resolutionAttachment.caption ||
                      `Uploaded on ${item.resolutionAttachment.uploadedAtIst}`}
                  </p>
                </>
              ) : (
                <div className="p-gutter-md rounded bg-light-surface-container-low border border-light-outline-variant">
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    Resolution evidence will appear here once field work is completed and verified.
                  </p>
                </div>
              )}
            </article>

            <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-md flex flex-col gap-gutter-sm">
              <h2 className="font-title text-title-md text-light-on-surface">
                Original submission
              </h2>
              {item.submissionAttachment ? (
                <ResilientImage
                  src={item.submissionAttachment.url}
                  alt={item.submissionAttachment.caption || 'Original issue photograph'}
                  className="w-full h-36 object-cover rounded border border-light-outline-variant"
                />
              ) : (
                <div className="p-gutter-sm rounded bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface-variant">
                  No photograph attached to original submission.
                </div>
              )}
              <p className="font-body text-body-sm text-light-on-surface-variant">
                {item.coordinates} · {item.address}
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                {item.description}
              </p>
            </article>

            {caseNotifs.length > 0 && (
              <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-md flex flex-col gap-gutter-xs">
                <h2 className="font-title text-title-md text-light-on-surface">
                  Email notification log
                </h2>
                {caseNotifs.map((n) => (
                  <div
                    key={n.id}
                    className="flex items-center justify-between text-body-sm border-t border-light-outline-variant pt-gutter-xs first:border-t-0 first:pt-0"
                  >
                    <span className="text-light-on-surface-variant">
                      {n.templateType.replace(/_/g, ' ')}
                    </span>
                    <span
                      className={`font-label text-label-sm ${
                        n.outcome === 'delivered' ? 'text-success' : 'text-light-error'
                      }`}
                    >
                      {n.outcome} · {n.timestampIst.split(',')[1]?.trim() || n.timestampIst}
                    </span>
                  </div>
                ))}
              </article>
            )}
          </aside>
        </div>
      </main>

      <Footer leftText="Nagpur Municipal Pilot · Internal staff notes are hidden from citizen timelines." />
    </div>
  );
};
