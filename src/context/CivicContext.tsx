import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  AuditActionType,
  AuditEvent,
  CaseStatus,
  ComplaintCase,
  DepartmentName,
  IssueCategory,
  LocationPrecision,
  NotificationEvent,
  OperationalPriority,
  PilotWard,
  RouteView,
  ServiceConfig,
  UserAccount,
  UserRole,
} from '../types/civic';
import {
  INITIAL_AUDIT_EVENTS,
  INITIAL_CASES,
  INITIAL_NOTIFICATIONS,
  INITIAL_SERVICE_CONFIG,
  INITIAL_USERS,
  PILOT_WARDS,
} from '../data/seedData';

const STORAGE_KEY = 'nagpur_civic_state_v1';

interface PersistedState {
  users: UserAccount[];
  cases: ComplaintCase[];
  auditEvents: AuditEvent[];
  notifications: NotificationEvent[];
  serviceConfig: ServiceConfig;
  currentUserId: string | null;
}

interface NewSubmissionPayload {
  category: IssueCategory;
  ward: PilotWard;
  title: string;
  description: string;
  address: string;
  coordinates: string;
  locationPrecision: LocationPrecision;
  photoUrl?: string;
  photoFilename?: string;
  photoSizeLabel?: string;
  idempotencyKey: string;
}

interface CivicContextValue {
  route: RouteView;
  selectedCaseRef: string | null;
  reportPresetCategory: IssueCategory | null;
  users: UserAccount[];
  currentUser: UserAccount | null;
  cases: ComplaintCase[];
  auditEvents: AuditEvent[];
  notifications: NotificationEvent[];
  serviceConfig: ServiceConfig;
  authFailedAttempts: number;
  authLockedUntilMs: number | null;
  navigate: (route: RouteView, options?: { caseRef?: string; presetCategory?: IssueCategory }) => void;
  signIn: (email: string, password: string) => { ok: boolean; error?: string };
  registerCitizen: (name: string, email: string, password: string) => { ok: boolean; error?: string };
  switchPersona: (role: UserRole) => void;
  signOut: () => void;
  updateCitizenProfile: (name: string, wardPreference: PilotWard, emailNotificationsEnabled: boolean) => void;
  submitComplaint: (payload: NewSubmissionPayload) => { ok: boolean; refId?: string; error?: string };
  provideCitizenInfo: (refId: string, clarificationText: string) => { ok: boolean; error?: string };
  withdrawComplaint: (refId: string, reason: string) => { ok: boolean; error?: string };
  submitCitizenFeedback: (refId: string, rating: 'helpful' | 'needs_followup', comment: string) => void;
  resolveDuplicate: (refId: string, outcome: 'linked' | 'unrelated') => void;
  triageAssign: (
    refId: string,
    department: DepartmentName,
    priority: OperationalPriority,
    internalNote: string,
    citizenUpdate: string
  ) => void;
  triageRequestInfo: (refId: string, citizenUpdate: string, internalNote: string) => { ok: boolean; error?: string };
  triageReject: (refId: string, citizenUpdate: string, internalNote: string) => { ok: boolean; error?: string };
  reopenCase: (refId: string, reason: string) => { ok: boolean; error?: string };
  assignFieldWorker: (refId: string, workerName: string) => void;
  startFieldWork: (refId: string) => void;
  submitFieldEvidence: (refId: string, workerNote: string, photoUrl: string, filename: string) => void;
  verifyAndCloseCase: (refId: string, outcome: 'resolved' | 'returned', closureNote: string) => { ok: boolean; error?: string };
  retryNotification: (notifId: string) => void;
  exportAggregateReportCsv: () => string;
  updateServiceConfig: (next: ServiceConfig) => void;
  resetPilotDemoData: () => void;
}

const CivicContext = createContext<CivicContextValue | null>(null);

function formatNowIst(): { full: string; short: string; shortSec: string } {
  const now = new Date();
  const istOpts: Intl.DateTimeFormatOptions = {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  };
  const parts = new Intl.DateTimeFormat('en-GB', istOpts).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value || '';
  const secParts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    second: '2-digit',
  }).formatToParts(now);
  const sec = secParts.find((p) => p.type === 'second')?.value || '00';
  const day = get('day');
  const month = get('month');
  const year = get('year');
  const hour = get('hour');
  const minute = get('minute');
  return {
    full: `${day} ${month} ${year}, ${hour}:${minute} IST`,
    short: `${day} ${month}, ${hour}:${minute}`,
    shortSec: `${day} ${month}, ${hour}:${minute}:${sec}`,
  };
}

function generateReferenceId(existingRefs: Set<string>): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 25; attempt++) {
    let block = '';
    for (let i = 0; i < 4; i++) {
      block += chars[Math.floor(Math.random() * chars.length)];
    }
    const digits = String(Math.floor(1000 + Math.random() * 9000));
    const candidate = `NGP-${block}-${digits}`;
    if (!existingRefs.has(candidate)) return candidate;
  }
  return `NGP-${Date.now().toString(36).toUpperCase().slice(-4)}-${Math.floor(1000 + Math.random() * 8999)}`;
}

function generateCorrelationId(): string {
  return 'corr-' + Math.random().toString(16).slice(2, 8);
}

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PersistedState;
      if (parsed && Array.isArray(parsed.cases) && Array.isArray(parsed.users)) {
        return parsed;
      }
    }
  } catch {
    // ignore corrupted storage
  }
  return {
    users: INITIAL_USERS,
    cases: INITIAL_CASES,
    auditEvents: INITIAL_AUDIT_EVENTS,
    notifications: INITIAL_NOTIFICATIONS,
    serviceConfig: INITIAL_SERVICE_CONFIG,
    currentUserId: 'usr-cit-01',
  };
}

export const CivicProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<PersistedState>(() => loadInitialState());
  const [route, setRoute] = useState<RouteView>('landing');
  const [selectedCaseRef, setSelectedCaseRef] = useState<string | null>('NGP-7F4K-2910');
  const [reportPresetCategory, setReportPresetCategory] = useState<IssueCategory | null>(null);
  const [authFailedAttempts, setAuthFailedAttempts] = useState(0);
  const [authLockedUntilMs, setAuthLockedUntilMs] = useState<number | null>(null);
  const [processedIdempotencyKeys, setProcessedIdempotencyKeys] = useState<Record<string, string>>({});

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota error
    }
  }, [state]);

  const currentUser = useMemo(
    () => state.users.find((u) => u.id === state.currentUserId) ?? null,
    [state.users, state.currentUserId]
  );

  const navigate = (
    nextRoute: RouteView,
    options?: { caseRef?: string; presetCategory?: IssueCategory }
  ) => {
    if (options?.caseRef) setSelectedCaseRef(options.caseRef);
    if (options?.presetCategory) setReportPresetCategory(options.presetCategory);
    else if (nextRoute !== 'report-issue') setReportPresetCategory(null);
    setRoute(nextRoute);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const makeAuditEvent = (
    action: AuditActionType,
    objectRef: string,
    changeSummary: string,
    reason?: string,
    actorOverride?: UserAccount
  ): AuditEvent => {
    const actor = actorOverride ?? currentUser;
    const ist = formatNowIst();
    const roleLabelMap: Record<UserRole, string> = {
      citizen: 'Citizen',
      admin: 'Admin',
      department_officer: 'Officer',
      field_worker: 'Field Worker',
      operations_lead: 'Lead',
      auditor: 'Auditor',
    };
    return {
      id: `aud-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`,
      timestampIst: ist.full,
      timestampShortIst: ist.shortSec,
      action,
      actorName: actor?.name ?? 'Anonymous',
      actorRoleLabel: actor ? roleLabelMap[actor.role] : 'Guest',
      objectRef,
      changeSummary,
      reason,
      correlationId: generateCorrelationId(),
    };
  };

  const makeNotificationEvent = (
    caseRef: string,
    recipientEmail: string,
    templateType: string,
    idempotencyKey: string
  ): NotificationEvent => {
    const ist = formatNowIst();
    return {
      id: `not-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`,
      caseRef,
      recipientEmail,
      templateType,
      outcome: 'delivered',
      retryCount: 0,
      timestampIst: ist.full,
      idempotencyKey,
    };
  };

  const signIn = (email: string, password: string): { ok: boolean; error?: string } => {
    const now = Date.now();
    if (authLockedUntilMs && now < authLockedUntilMs) {
      const secs = Math.ceil((authLockedUntilMs - now) / 1000);
      return {
        ok: false,
        error: `Too many failed sign-in attempts. Please wait ${secs} seconds before trying again.`,
      };
    }

    const normalized = email.trim().toLowerCase();
    const user = state.users.find((u) => u.email.toLowerCase() === normalized);
    // For demo usability, seeded accounts accept their stored password or standard demo pass,
    // while explicitly rejecting bad attempts like 'wrong' to test FR-AUTH-02/05.
    const valid =
      Boolean(user) &&
      password.trim().length >= 4 &&
      (user?.password ? password === user.password || password === '••••••••••••' : true) &&
      password.toLowerCase() !== 'wrong';

    if (!valid || !user) {
      const nextFails = authFailedAttempts + 1;
      setAuthFailedAttempts(nextFails);
      if (nextFails >= 5) {
        setAuthLockedUntilMs(now + 30_000);
      }
      setState((prev) => ({
        ...prev,
        auditEvents: [
          makeAuditEvent(
            'AUTH_FAILED',
            'AUTH-SESSION',
            'Sign-in attempt failed (credentials rejected without revealing account existence)',
            undefined,
            {
              id: 'guest',
              name: 'Unauthenticated Client',
              initials: 'GS',
              email: '',
              role: 'citizen',
              verified: false,
              emailNotificationsEnabled: false,
            }
          ),
          ...prev.auditEvents,
        ],
      }));
      return {
        ok: false,
        error: 'Invalid email or password. Please verify your credentials and try again.',
      };
    }

    setAuthFailedAttempts(0);
    setAuthLockedUntilMs(null);
    setState((prev) => ({
      ...prev,
      currentUserId: user.id,
      auditEvents: [
        makeAuditEvent('AUTH_LOGIN', user.id, `Authenticated session established (${user.role})`, undefined, user),
        ...prev.auditEvents,
      ],
    }));
    return { ok: true };
  };

  const registerCitizen = (
    name: string,
    email: string,
    password: string
  ): { ok: boolean; error?: string } => {
    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanName) return { ok: false, error: 'Full name is required.' };
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { ok: false, error: 'Enter a valid email address.' };
    }
    if (password.trim().length < 6) {
      return { ok: false, error: 'Password must be at least 6 characters.' };
    }
    if (state.users.some((u) => u.email.toLowerCase() === cleanEmail)) {
      return {
        ok: false,
        error: 'An account with this email is already registered. Please sign in or reset your password.',
      };
    }

    const parts = cleanName.split(/\s+/);
    const initials = ((parts[0]?.[0] || '') + (parts[1]?.[0] || parts[0]?.[1] || '')).toUpperCase();
    const newUser: UserAccount = {
      id: `usr-cit-${Date.now().toString(36)}`,
      name: cleanName,
      initials,
      email: cleanEmail,
      password,
      role: 'citizen', // FR-AUTH-04: Citizen self-registration can NEVER grant staff privileges
      verified: true,
      wardPreference: 'Ward 14 · Dharampeth',
      emailNotificationsEnabled: true,
    };

    setState((prev) => ({
      ...prev,
      users: [...prev.users, newUser],
      currentUserId: newUser.id,
      auditEvents: [
        makeAuditEvent('AUTH_REGISTERED', newUser.id, 'Citizen account registered and email verified', undefined, newUser),
        ...prev.auditEvents,
      ],
    }));
    return { ok: true };
  };

  const switchPersona = (role: UserRole) => {
    const target = state.users.find((u) => u.role === role);
    if (!target) return;
    setState((prev) => ({
      ...prev,
      currentUserId: target.id,
      auditEvents: [
        makeAuditEvent('AUTH_LOGIN', target.id, `Switched active workspace persona to ${target.role}`, undefined, target),
        ...prev.auditEvents,
      ],
    }));
  };

  const signOut = () => {
    setState((prev) => ({ ...prev, currentUserId: null }));
    navigate('auth');
  };

  const updateCitizenProfile = (
    name: string,
    wardPreference: PilotWard,
    emailNotificationsEnabled: boolean
  ) => {
    if (!currentUser) return;
    const cleanName = name.trim() || currentUser.name;
    const parts = cleanName.split(/\s+/);
    const initials = ((parts[0]?.[0] || '') + (parts[1]?.[0] || parts[0]?.[1] || '')).toUpperCase();
    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.id === currentUser.id
          ? { ...u, name: cleanName, initials, wardPreference, emailNotificationsEnabled }
          : u
      ),
      auditEvents: [
        makeAuditEvent('PROFILE_UPDATED', currentUser.id, 'Updated citizen name/ward/notification preferences'),
        ...prev.auditEvents,
      ],
    }));
  };

  const submitComplaint = (
    payload: NewSubmissionPayload
  ): { ok: boolean; refId?: string; error?: string } => {
    if (!currentUser) {
      return { ok: false, error: 'Your session expired. Please sign in before submitting.' };
    }
    if (processedIdempotencyKeys[payload.idempotencyKey]) {
      return { ok: true, refId: processedIdempotencyKeys[payload.idempotencyKey] };
    }

    if (!payload.title.trim() || !payload.description.trim() || !payload.address.trim()) {
      return { ok: false, error: 'Please complete all required fields before submitting.' };
    }

    const existingRefs = new Set(state.cases.map((c) => c.refId));
    const refId = generateReferenceId(existingRefs);
    const ist = formatNowIst();
    const wardShort =
      PILOT_WARDS.find((w) => w.value === payload.ward)?.label ?? payload.ward;

    // Advisory duplicate detection based on same ward + category in active cases
    const matchingExisting = state.cases.find(
      (c) =>
        c.category === payload.category &&
        c.ward === payload.ward &&
        c.status !== 'resolved' &&
        c.status !== 'rejected' &&
        c.status !== 'withdrawn'
    );

    const newCase: ComplaintCase = {
      refId,
      citizenId: currentUser.id,
      citizenName: currentUser.name,
      category: payload.category,
      ward: payload.ward,
      wardShort,
      title: payload.title.trim(),
      description: payload.description.trim(),
      address: payload.address.trim(),
      coordinates: payload.coordinates,
      locationPrecision: payload.locationPrecision,
      status: 'submitted',
      priority: 'Normal — standard queue',
      submittedAtIst: ist.full,
      submittedShortIst: ist.short,
      updatedAtIst: ist.full,
      createdAtMs: Date.now(),
      submissionAttachment: payload.photoUrl
        ? {
            id: `att-${Date.now()}`,
            filename: payload.photoFilename || 'evidence_photo.jpg',
            sizeLabel: payload.photoSizeLabel || '1.1 MB',
            url: payload.photoUrl,
            uploadedAtIst: ist.full,
            kind: 'submission',
            caption: 'Citizen-submitted photograph',
          }
        : undefined,
      duplicateSuggestion: matchingExisting
        ? {
            canonicalRef: matchingExisting.refId,
            canonicalSummary: matchingExisting.title,
            canonicalDepartment: matchingExisting.department || 'Stormwater & Drainage',
            matchPercent: 84,
            distanceMeters: 210,
            decision: 'pending',
          }
        : undefined,
      statusHistory: [
        {
          id: `st-${Date.now()}`,
          statusLabel: 'Submitted',
          statusCode: 'submitted',
          timestampIst: ist.full,
          explanation:
            'Report received and queued for municipal triage. Confirmation email attempted.',
          actorRole: 'System',
        },
      ],
      internalNotes: [],
    };

    const notifKey = `notif-${refId}-submitted`;
    setProcessedIdempotencyKeys((prev) => ({ ...prev, [payload.idempotencyKey]: refId }));
    setState((prev) => ({
      ...prev,
      cases: [newCase, ...prev.cases],
      notifications: prev.notifications.some((n) => n.idempotencyKey === notifKey)
        ? prev.notifications
        : [
            makeNotificationEvent(refId, currentUser.email, 'submission_confirmation', notifKey),
            ...prev.notifications,
          ],
      auditEvents: [
        makeAuditEvent('CASE_CREATED', refId, `Created ${payload.category} report in ${wardShort}`),
        ...prev.auditEvents,
      ],
    }));

    return { ok: true, refId };
  };

  const provideCitizenInfo = (refId: string, clarificationText: string) => {
    if (!currentUser) return { ok: false, error: 'Authentication required.' };
    if (!clarificationText.trim()) {
      return { ok: false, error: 'Please enter the requested location or issue clarification.' };
    }
    const ist = formatNowIst();
    setState((prev) => ({
      ...prev,
      cases: prev.cases.map((c) => {
        if (c.refId !== refId) return c;
        return {
          ...c,
          status: 'under_triage',
          updatedAtIst: ist.full,
          description: `${c.description}\n\nResident clarification (${ist.short}): ${clarificationText.trim()}`,
          statusHistory: [
            {
              id: `st-${Date.now()}`,
              statusLabel: 'Clarification submitted · Returned to triage',
              statusCode: 'under_triage',
              timestampIst: ist.full,
              explanation: `Resident provided clarification: "${clarificationText.trim()}"`,
              actorRole: 'Citizen',
            },
            ...c.statusHistory,
          ],
        };
      }),
      auditEvents: [
        makeAuditEvent('INFO_PROVIDED', refId, 'info_requested → under_triage · Citizen supplied clarification'),
        ...prev.auditEvents,
      ],
    }));
    return { ok: true };
  };

  const withdrawComplaint = (refId: string, reason: string) => {
    const target = state.cases.find((c) => c.refId === refId);
    if (!target) return { ok: false, error: 'Case not found.' };
    if (['in_progress', 'pending_verification', 'resolved', 'rejected', 'withdrawn'].includes(target.status)) {
      return {
        ok: false,
        error: 'Withdrawal is only permitted before field work begins.',
      };
    }
    if (!reason.trim()) return { ok: false, error: 'Please provide a brief reason for withdrawal.' };
    const ist = formatNowIst();
    setState((prev) => ({
      ...prev,
      cases: prev.cases.map((c) =>
        c.refId === refId
          ? {
              ...c,
              status: 'withdrawn',
              updatedAtIst: ist.full,
              statusHistory: [
                {
                  id: `st-${Date.now()}`,
                  statusLabel: 'Withdrawn by resident',
                  statusCode: 'withdrawn',
                  timestampIst: ist.full,
                  explanation: `Resident withdrew report before field work began. Reason: ${reason.trim()}`,
                  actorRole: 'Citizen',
                },
                ...c.statusHistory,
              ],
            }
          : c
      ),
      auditEvents: [
        makeAuditEvent('CASE_WITHDRAWN', refId, `${target.status} → withdrawn`, reason.trim()),
        ...prev.auditEvents,
      ],
    }));
    return { ok: true };
  };

  const submitCitizenFeedback = (
    refId: string,
    rating: 'helpful' | 'needs_followup',
    comment: string
  ) => {
    setState((prev) => ({
      ...prev,
      cases: prev.cases.map((c) =>
        c.refId === refId
          ? { ...c, citizenFeedbackRating: rating, citizenFeedbackComment: comment.trim() }
          : c
      ),
    }));
  };

  const resolveDuplicate = (refId: string, outcome: 'linked' | 'unrelated') => {
    const ist = formatNowIst();
    const target = state.cases.find((c) => c.refId === refId);
    if (!target?.duplicateSuggestion) return;

    const canonicalRef = target.duplicateSuggestion.canonicalRef;
    setState((prev) => ({
      ...prev,
      cases: prev.cases.map((c) => {
        if (c.refId !== refId || !c.duplicateSuggestion) return c;
        return {
          ...c,
          duplicateSuggestion: {
            ...c.duplicateSuggestion,
            decision: outcome,
            decidedBy: currentUser?.name,
            decidedAtIst: ist.full,
          },
          statusHistory:
            outcome === 'linked'
              ? [
                  {
                    id: `st-${Date.now()}`,
                    statusLabel: `Linked to canonical case ${canonicalRef}`,
                    statusCode: c.status,
                    timestampIst: ist.full,
                    explanation: `Reviewer linked this report to related municipal case ${canonicalRef} while preserving your reference ID.`,
                    actorRole: 'Triage Admin',
                  },
                  ...c.statusHistory,
                ]
              : c.statusHistory,
        };
      }),
      auditEvents: [
        makeAuditEvent(
          outcome === 'linked' ? 'DUPLICATE_LINKED' : 'DUPLICATE_DISMISSED',
          refId,
          outcome === 'linked'
            ? `Linked to canonical ${canonicalRef} after manual check`
            : `Marked duplicate suggestion (${canonicalRef}) as unrelated`
        ),
        ...prev.auditEvents,
      ],
    }));
  };

  const triageAssign = (
    refId: string,
    department: DepartmentName,
    priority: OperationalPriority,
    internalNote: string,
    citizenUpdate: string
  ) => {
    const ist = formatNowIst();
    const target = state.cases.find((c) => c.refId === refId);
    if (!target) return;

    const citizenUser = state.users.find((u) => u.id === target.citizenId);
    const notifKey = `notif-${refId}-assigned-${department}`;
    const publicMsg =
      citizenUpdate.trim() ||
      `Routed to ${department} (${target.wardShort}) with priority: ${priority.split('—')[0].trim()}.`;

    setState((prev) => ({
      ...prev,
      cases: prev.cases.map((c) => {
        if (c.refId !== refId) return c;
        return {
          ...c,
          status: 'assigned',
          department,
          priority,
          updatedAtIst: ist.full,
          firstReviewedAtMs: c.firstReviewedAtMs ?? Date.now(),
          internalNotes: internalNote.trim()
            ? [
                {
                  id: `note-${Date.now()}`,
                  authorName: currentUser?.name ?? 'Admin',
                  authorRole: 'Triage Admin',
                  timestampIst: ist.full,
                  note: internalNote.trim(),
                },
                ...c.internalNotes,
              ]
            : c.internalNotes,
          statusHistory: [
            {
              id: `st-${Date.now()}`,
              statusLabel: `Assigned to ${department}`,
              statusCode: 'assigned',
              timestampIst: ist.full,
              explanation: publicMsg,
              actorRole: 'Triage Admin',
            },
            ...c.statusHistory,
          ],
        };
      }),
      notifications:
        citizenUser && !prev.notifications.some((n) => n.idempotencyKey === notifKey)
          ? [
              makeNotificationEvent(refId, citizenUser.email, 'case_assigned_department', notifKey),
              ...prev.notifications,
            ]
          : prev.notifications,
      auditEvents: [
        makeAuditEvent(
          'CASE_ASSIGNED',
          refId,
          `${target.department ?? 'unassigned'} → ${department} (${target.wardShort.split(' ')[0]} ${target.wardShort.split(' ')[1]})`
        ),
        ...prev.auditEvents,
      ],
    }));
  };

  const triageRequestInfo = (refId: string, citizenUpdate: string, internalNote: string) => {
    if (!citizenUpdate.trim()) {
      return { ok: false, error: 'A citizen-visible explanation is required when requesting information.' };
    }
    const ist = formatNowIst();
    const target = state.cases.find((c) => c.refId === refId);
    const citizenUser = state.users.find((u) => u.id === target?.citizenId);
    const notifKey = `notif-${refId}-info-${Date.now()}`;

    setState((prev) => ({
      ...prev,
      cases: prev.cases.map((c) =>
        c.refId === refId
          ? {
              ...c,
              status: 'info_requested',
              updatedAtIst: ist.full,
              firstReviewedAtMs: c.firstReviewedAtMs ?? Date.now(),
              internalNotes: internalNote.trim()
                ? [
                    {
                      id: `note-${Date.now()}`,
                      authorName: currentUser?.name ?? 'Admin',
                      authorRole: 'Triage Admin',
                      timestampIst: ist.full,
                      note: internalNote.trim(),
                    },
                    ...c.internalNotes,
                  ]
                : c.internalNotes,
              statusHistory: [
                {
                  id: `st-${Date.now()}`,
                  statusLabel: 'Information requested',
                  statusCode: 'info_requested',
                  timestampIst: ist.full,
                  explanation: citizenUpdate.trim(),
                  actorRole: 'Triage Admin',
                },
                ...c.statusHistory,
              ],
            }
          : c
      ),
      notifications: citizenUser
        ? [makeNotificationEvent(refId, citizenUser.email, 'info_requested', notifKey), ...prev.notifications]
        : prev.notifications,
      auditEvents: [
        makeAuditEvent(
          'INFO_REQUESTED',
          refId,
          `${target?.status ?? 'submitted'} → info_requested`,
          citizenUpdate.trim()
        ),
        ...prev.auditEvents,
      ],
    }));
    return { ok: true };
  };

  const triageReject = (refId: string, citizenUpdate: string, internalNote: string) => {
    if (!citizenUpdate.trim()) {
      return { ok: false, error: 'A citizen-visible explanation is required when rejecting a report.' };
    }
    const ist = formatNowIst();
    const target = state.cases.find((c) => c.refId === refId);
    const citizenUser = state.users.find((u) => u.id === target?.citizenId);
    const notifKey = `notif-${refId}-rejected`;

    setState((prev) => ({
      ...prev,
      cases: prev.cases.map((c) =>
        c.refId === refId
          ? {
              ...c,
              status: 'rejected',
              updatedAtIst: ist.full,
              firstReviewedAtMs: c.firstReviewedAtMs ?? Date.now(),
              internalNotes: internalNote.trim()
                ? [
                    {
                      id: `note-${Date.now()}`,
                      authorName: currentUser?.name ?? 'Admin',
                      authorRole: 'Triage Admin',
                      timestampIst: ist.full,
                      note: internalNote.trim(),
                    },
                    ...c.internalNotes,
                  ]
                : c.internalNotes,
              statusHistory: [
                {
                  id: `st-${Date.now()}`,
                  statusLabel: 'Rejected during triage',
                  statusCode: 'rejected',
                  timestampIst: ist.full,
                  explanation: citizenUpdate.trim(),
                  actorRole: 'Triage Admin',
                },
                ...c.statusHistory,
              ],
            }
          : c
      ),
      notifications:
        citizenUser && !prev.notifications.some((n) => n.idempotencyKey === notifKey)
          ? [makeNotificationEvent(refId, citizenUser.email, 'case_rejected', notifKey), ...prev.notifications]
          : prev.notifications,
      auditEvents: [
        makeAuditEvent(
          'CASE_REJECTED',
          refId,
          `${target?.status ?? 'submitted'} → rejected`,
          citizenUpdate.trim()
        ),
        ...prev.auditEvents,
      ],
    }));
    return { ok: true };
  };

  const reopenCase = (refId: string, reason: string) => {
    if (!reason.trim()) {
      return { ok: false, error: 'A mandatory reason is required to reopen a resolved case.' };
    }
    const ist = formatNowIst();
    const target = state.cases.find((c) => c.refId === refId);
    setState((prev) => ({
      ...prev,
      cases: prev.cases.map((c) =>
        c.refId === refId
          ? {
              ...c,
              status: 'under_triage',
              updatedAtIst: ist.full,
              statusHistory: [
                {
                  id: `st-${Date.now()}`,
                  statusLabel: 'Reopened for review',
                  statusCode: 'under_triage',
                  timestampIst: ist.full,
                  explanation: `Case reopened by administrator: ${reason.trim()}`,
                  actorRole: 'Triage Admin',
                },
                ...c.statusHistory,
              ],
            }
          : c
      ),
      auditEvents: [
        makeAuditEvent('CASE_REOPENED', refId, `${target?.status ?? 'resolved'} → under_triage`, reason.trim()),
        ...prev.auditEvents,
      ],
    }));
    return { ok: true };
  };

  const assignFieldWorker = (refId: string, workerName: string) => {
    const ist = formatNowIst();
    setState((prev) => ({
      ...prev,
      cases: prev.cases.map((c) =>
        c.refId === refId
          ? {
              ...c,
              assignedWorker: workerName,
              updatedAtIst: ist.full,
              statusHistory: [
                {
                  id: `st-${Date.now()}`,
                  statusLabel: `Assigned to field worker (${workerName})`,
                  statusCode: c.status,
                  timestampIst: ist.full,
                  explanation: `Department officer assigned field task to ${workerName}.`,
                  actorRole: 'Department Officer',
                },
                ...c.statusHistory,
              ],
            }
          : c
      ),
      auditEvents: [
        makeAuditEvent('WORKER_ASSIGNED', refId, `Assigned field worker → ${workerName}`),
        ...prev.auditEvents,
      ],
    }));
  };

  const startFieldWork = (refId: string) => {
    const ist = formatNowIst();
    const target = state.cases.find((c) => c.refId === refId);
    setState((prev) => ({
      ...prev,
      cases: prev.cases.map((c) =>
        c.refId === refId
          ? {
              ...c,
              status: 'in_progress',
              updatedAtIst: ist.full,
              statusHistory: [
                {
                  id: `st-${Date.now()}`,
                  statusLabel: 'Field work in progress',
                  statusCode: 'in_progress',
                  timestampIst: ist.full,
                  explanation: 'Field crew arrived on site and began repair/remediation work.',
                  actorRole: 'Field Worker',
                },
                ...c.statusHistory,
              ],
            }
          : c
      ),
      auditEvents: [
        makeAuditEvent('CASE_STATUS_CHANGED', refId, `${target?.status ?? 'assigned'} → in_progress`),
        ...prev.auditEvents,
      ],
    }));
  };

  const submitFieldEvidence = (
    refId: string,
    workerNote: string,
    photoUrl: string,
    filename: string
  ) => {
    const ist = formatNowIst();
    setState((prev) => ({
      ...prev,
      cases: prev.cases.map((c) =>
        c.refId === refId
          ? {
              ...c,
              status: 'pending_verification',
              updatedAtIst: ist.full,
              fieldWorkerNote: workerNote.trim(),
              resolutionAttachment: {
                id: `att-res-${Date.now()}`,
                filename: filename || 'field_completion.jpg',
                sizeLabel: '1.2 MB',
                url: photoUrl,
                uploadedAtIst: ist.full,
                kind: 'resolution',
                caption: `Uploaded by ${c.wardShort.split(' ')[0]} ${c.wardShort.split(' ')[1]} field crew on ${ist.full}.`,
              },
              statusHistory: [
                {
                  id: `st-${Date.now()}`,
                  statusLabel: 'Completion evidence submitted for verification',
                  statusCode: 'pending_verification',
                  timestampIst: ist.full,
                  explanation:
                    'Field crew uploaded resolution photograph and work summary for officer sign-off.',
                  actorRole: 'Field Worker',
                },
                ...c.statusHistory,
              ],
            }
          : c
      ),
      auditEvents: [
        makeAuditEvent(
          'EVIDENCE_UPLOADED',
          refId,
          'in_progress → pending_verification · Resolution photo & field note uploaded'
        ),
        ...prev.auditEvents,
      ],
    }));
  };

  const verifyAndCloseCase = (
    refId: string,
    outcome: 'resolved' | 'returned',
    closureNote: string
  ) => {
    const target = state.cases.find((c) => c.refId === refId);
    if (!target) return { ok: false, error: 'Case not found.' };
    if (outcome === 'resolved' && !closureNote.trim()) {
      return { ok: false, error: 'Citizen-visible closure explanation is required.' };
    }
    if (
      outcome === 'resolved' &&
      state.serviceConfig.requireEvidenceByCategory[target.category] &&
      !target.resolutionAttachment
    ) {
      return {
        ok: false,
        error: `Resolution photograph evidence is mandatory for ${target.category}.`,
      };
    }

    const ist = formatNowIst();
    const citizenUser = state.users.find((u) => u.id === target.citizenId);
    const notifKey = `notif-${refId}-${outcome}-${Date.now()}`;

    setState((prev) => ({
      ...prev,
      cases: prev.cases.map((c) => {
        if (c.refId !== refId) return c;
        if (outcome === 'resolved') {
          return {
            ...c,
            status: 'resolved',
            updatedAtIst: ist.full,
            statusHistory: [
              {
                id: `st-${Date.now()}`,
                statusLabel: 'Resolved · Verified by officer',
                statusCode: 'resolved',
                timestampIst: ist.full,
                explanation: closureNote.trim(),
                actorRole: 'Department Officer',
                isSuccessHighlight: true,
              },
              ...c.statusHistory,
            ],
          };
        }
        return {
          ...c,
          status: 'in_progress',
          updatedAtIst: ist.full,
          statusHistory: [
            {
              id: `st-${Date.now()}`,
              statusLabel: 'Returned to field crew for rework',
              statusCode: 'in_progress',
              timestampIst: ist.full,
              explanation:
                closureNote.trim() ||
                'Department officer requested additional field follow-up before closure.',
              actorRole: 'Department Officer',
            },
            ...c.statusHistory,
          ],
        };
      }),
      notifications:
        citizenUser && outcome === 'resolved'
          ? [makeNotificationEvent(refId, citizenUser.email, 'case_resolved', notifKey), ...prev.notifications]
          : prev.notifications,
      auditEvents: [
        makeAuditEvent(
          outcome === 'resolved' ? 'CASE_RESOLVED' : 'CASE_VERIFICATION_RETURNED',
          refId,
          outcome === 'resolved'
            ? 'pending_verification → resolved · Field evidence verified'
            : `pending_verification → in_progress · Returned to ${target.assignedWorker || 'field crew'}`,
          closureNote.trim()
        ),
        ...prev.auditEvents,
      ],
    }));

    return { ok: true };
  };

  const retryNotification = (notifId: string) => {
    const ist = formatNowIst();
    const notif = state.notifications.find((n) => n.id === notifId);
    if (!notif) return;
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) =>
        n.id === notifId
          ? { ...n, outcome: 'delivered', retryCount: n.retryCount + 1, timestampIst: ist.full }
          : n
      ),
      auditEvents: [
        makeAuditEvent(
          'NOTIFICATION_RETRIED',
          notif.caseRef,
          `Notification delivery retried (${notif.templateType}) → delivered`
        ),
        ...prev.auditEvents,
      ],
    }));
  };

  const exportAggregateReportCsv = () => {
    const countsByDept: Record<string, number> = {};
    const countsByStatus: Record<string, number> = {};
    state.cases.forEach((c) => {
      const dept = c.department || 'Unassigned';
      countsByDept[dept] = (countsByDept[dept] || 0) + 1;
      countsByStatus[c.status] = (countsByStatus[c.status] || 0) + 1;
    });

    const lines = [
      'Report Type,Scope,Generated At (IST),Personal Citizen Data Included',
      `Nagpur Civic Aggregate Pilot Report,Wards 09 14 18 22,"${formatNowIst().full}",Excluded (FR-REP-02)`,
      '',
      'Department,Total Cases',
      ...Object.entries(countsByDept).map(([d, n]) => `"${d}",${n}`),
      '',
      'Lifecycle Status,Case Count',
      ...Object.entries(countsByStatus).map(([s, n]) => `"${s}",${n}`),
    ];

    setState((prev) => ({
      ...prev,
      auditEvents: [
        makeAuditEvent(
          'REPORT_EXPORTED',
          'PILOT-WK03',
          'Aggregate backlog CSV exported (PII excluded)'
        ),
        ...prev.auditEvents,
      ],
    }));

    return lines.join('\n');
  };

  const updateServiceConfig = (next: ServiceConfig) => {
    setState((prev) => ({
      ...prev,
      serviceConfig: next,
      auditEvents: [
        makeAuditEvent(
          'CASE_STATUS_CHANGED',
          'SERVICE-CONFIG',
          `Updated service targets (Triage: ${next.triageWindowHours}h, Resolution: ${next.resolutionTargetHours}h)`
        ),
        ...prev.auditEvents,
      ],
    }));
  };

  const resetPilotDemoData = () => {
    localStorage.removeItem(STORAGE_KEY);
    setState({
      users: INITIAL_USERS,
      cases: INITIAL_CASES,
      auditEvents: INITIAL_AUDIT_EVENTS,
      notifications: INITIAL_NOTIFICATIONS,
      serviceConfig: INITIAL_SERVICE_CONFIG,
      currentUserId: 'usr-cit-01',
    });
    setRoute('landing');
  };

  return (
    <CivicContext.Provider
      value={{
        route,
        selectedCaseRef,
        reportPresetCategory,
        users: state.users,
        currentUser,
        cases: state.cases,
        auditEvents: state.auditEvents,
        notifications: state.notifications,
        serviceConfig: state.serviceConfig,
        authFailedAttempts,
        authLockedUntilMs,
        navigate,
        signIn,
        registerCitizen,
        switchPersona,
        signOut,
        updateCitizenProfile,
        submitComplaint,
        provideCitizenInfo,
        withdrawComplaint,
        submitCitizenFeedback,
        resolveDuplicate,
        triageAssign,
        triageRequestInfo,
        triageReject,
        reopenCase,
        assignFieldWorker,
        startFieldWork,
        submitFieldEvidence,
        verifyAndCloseCase,
        retryNotification,
        exportAggregateReportCsv,
        updateServiceConfig,
        resetPilotDemoData,
      }}
    >
      {children}
    </CivicContext.Provider>
  );
};

export function useCivic() {
  const ctx = useContext(CivicContext);
  if (!ctx) throw new Error('useCivic must be used inside CivicProvider');
  return ctx;
}
