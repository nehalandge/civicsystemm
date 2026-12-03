import React from 'react';
import { CaseStatus } from '../types/civic';

interface StatusBadgeProps {
  status: CaseStatus;
  hasDuplicate?: boolean;
  overSla?: boolean;
  context?: 'citizen' | 'staff' | 'dept';
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  status,
  hasDuplicate,
  overSla,
  context = 'citizen',
}) => {
  if (context === 'staff') {
    if (overSla) {
      return (
        <span
          role="status"
          className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-sm bg-light-error-container text-light-on-error-container font-label text-label-sm whitespace-nowrap"
        >
          <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
            schedule
          </span>
          <span>Over SLA</span>
        </span>
      );
    }
    if (hasDuplicate) {
      return (
        <span
          role="status"
          className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-sm bg-warning-container text-on-warning-container font-label text-label-sm whitespace-nowrap"
        >
          <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
            content_copy
          </span>
          <span>Possible duplicate</span>
        </span>
      );
    }
  }

  switch (status) {
    case 'resolved':
      return (
        <span
          role="status"
          className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-sm bg-success-container text-on-success-container font-label text-label-sm whitespace-nowrap"
        >
          <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
            check_circle
          </span>
          <span>Resolved</span>
        </span>
      );
    case 'pending_verification':
      return (
        <span
          role="status"
          className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-sm bg-success-container text-on-success-container font-label text-label-sm whitespace-nowrap"
        >
          <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
            fact_check
          </span>
          <span>{context === 'dept' ? 'Verify completion' : 'Assigned · Field work'}</span>
        </span>
      );
    case 'in_progress':
    case 'assigned':
      return (
        <span
          role="status"
          className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-sm bg-warning-container text-on-warning-container font-label text-label-sm whitespace-nowrap"
        >
          <span>
            {context === 'dept'
              ? status === 'in_progress'
                ? 'In field progress'
                : 'Queued'
              : 'Assigned · Field work'}
          </span>
        </span>
      );
    case 'info_requested':
      return (
        <span
          role="status"
          className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-sm bg-warning-container text-on-warning-container font-label text-label-sm whitespace-nowrap"
        >
          <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
            help_outline
          </span>
          <span>Info requested</span>
        </span>
      );
    case 'rejected':
      return (
        <span
          role="status"
          className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-sm bg-light-error-container text-light-on-error-container font-label text-label-sm whitespace-nowrap"
        >
          <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
            cancel
          </span>
          <span>Rejected</span>
        </span>
      );
    case 'withdrawn':
      return (
        <span
          role="status"
          className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-sm bg-light-surface-container-high text-light-on-surface-variant font-label text-label-sm whitespace-nowrap"
        >
          <span>Withdrawn</span>
        </span>
      );
    case 'under_triage':
      return (
        <span
          role="status"
          className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-sm bg-light-surface-variant text-light-on-surface-variant font-label text-label-sm whitespace-nowrap"
        >
          <span>Under triage</span>
        </span>
      );
    case 'submitted':
    default:
      return (
        <span
          role="status"
          className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-sm bg-light-surface-variant text-light-on-surface-variant font-label text-label-sm whitespace-nowrap"
        >
          <span>{context === 'citizen' ? 'Under triage' : 'Submitted'}</span>
        </span>
      );
  }
};
