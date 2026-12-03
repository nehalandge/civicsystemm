export type UserRole =
  | 'citizen'
  | 'admin'
  | 'department_officer'
  | 'field_worker'
  | 'operations_lead'
  | 'auditor';

export type IssueCategory =
  | 'Roads & Potholes'
  | 'Stormwater & Drainage'
  | 'Streetlights'
  | 'Solid Waste';

export type PilotWard =
  | 'Ward 14 · Dharampeth'
  | 'Ward 18 · Sitabuldi'
  | 'Ward 22 · Sadar'
  | 'Ward 09 · Civil Lines';

export type DepartmentName =
  | 'Stormwater & Drainage'
  | 'Roads & Engineering'
  | 'Electrical / Streetlights'
  | 'Solid Waste Management';

export type OperationalPriority =
  | 'High — safety hazard'
  | 'Normal — standard queue'
  | 'Low — minor maintenance';

export type CaseStatus =
  | 'submitted'
  | 'under_triage'
  | 'info_requested'
  | 'assigned'
  | 'in_progress'
  | 'pending_verification'
  | 'resolved'
  | 'rejected'
  | 'withdrawn';

export type LocationPrecision = 'GPS pin (verified)' | 'User-provided landmark';

export type RouteView =
  | 'landing'
  | 'auth'
  | 'citizen-dashboard'
  | 'report-issue'
  | 'case-detail'
  | 'admin-triage'
  | 'department-queue'
  | 'operations'
  | 'audit-log';

export interface UserAccount {
  id: string;
  name: string;
  initials: string;
  email: string;
  password?: string;
  role: UserRole;
  verified: boolean;
  departmentScope?: DepartmentName;
  wardPreference?: PilotWard;
  emailNotificationsEnabled: boolean;
}

export interface StatusEvent {
  id: string;
  statusLabel: string;
  statusCode: CaseStatus;
  timestampIst: string;
  explanation: string;
  actorRole: string;
  isSuccessHighlight?: boolean;
}

export interface InternalStaffNote {
  id: string;
  authorName: string;
  authorRole: string;
  timestampIst: string;
  note: string;
}

export interface DuplicateSuggestion {
  canonicalRef: string;
  canonicalSummary: string;
  canonicalDepartment: DepartmentName;
  matchPercent: number;
  distanceMeters: number;
  decision: 'pending' | 'linked' | 'unrelated';
  decidedBy?: string;
  decidedAtIst?: string;
}

export interface CaseAttachment {
  id: string;
  filename: string;
  sizeLabel: string;
  url: string;
  uploadedAtIst: string;
  kind: 'submission' | 'resolution';
  caption?: string;
}

export interface ComplaintCase {
  refId: string;
  citizenId: string;
  citizenName: string;
  category: IssueCategory;
  ward: PilotWard;
  wardShort: string;
  title: string;
  description: string;
  address: string;
  coordinates: string;
  locationPrecision: LocationPrecision;
  status: CaseStatus;
  priority: OperationalPriority;
  department?: DepartmentName;
  assignedWorker?: string;
  submittedAtIst: string;
  submittedShortIst: string;
  updatedAtIst: string;
  createdAtMs: number;
  firstReviewedAtMs?: number;
  overSla?: boolean;
  submissionAttachment?: CaseAttachment;
  resolutionAttachment?: CaseAttachment;
  fieldWorkerNote?: string;
  duplicateSuggestion?: DuplicateSuggestion;
  statusHistory: StatusEvent[];
  internalNotes: InternalStaffNote[];
  citizenFeedbackRating?: 'helpful' | 'needs_followup';
  citizenFeedbackComment?: string;
}

export type AuditActionType =
  | 'CASE_CREATED'
  | 'CASE_ASSIGNED'
  | 'WORKER_ASSIGNED'
  | 'DUPLICATE_LINKED'
  | 'DUPLICATE_DISMISSED'
  | 'INFO_REQUESTED'
  | 'INFO_PROVIDED'
  | 'CASE_REJECTED'
  | 'CASE_STATUS_CHANGED'
  | 'EVIDENCE_UPLOADED'
  | 'CASE_VERIFICATION_RETURNED'
  | 'CASE_RESOLVED'
  | 'CASE_REOPENED'
  | 'CASE_WITHDRAWN'
  | 'REPORT_EXPORTED'
  | 'AUTH_LOGIN'
  | 'AUTH_FAILED'
  | 'AUTH_REGISTERED'
  | 'PROFILE_UPDATED'
  | 'NOTIFICATION_RETRIED';

export interface AuditEvent {
  id: string;
  timestampIst: string;
  timestampShortIst: string;
  action: AuditActionType;
  actorName: string;
  actorRoleLabel: string;
  objectRef: string;
  changeSummary: string;
  reason?: string;
  correlationId: string;
}

export interface NotificationEvent {
  id: string;
  caseRef: string;
  recipientEmail: string;
  templateType: string;
  outcome: 'delivered' | 'failed' | 'queued';
  retryCount: number;
  timestampIst: string;
  idempotencyKey: string;
}

export interface ServiceConfig {
  triageWindowHours: number;
  resolutionTargetHours: number;
  requireEvidenceByCategory: Record<IssueCategory, boolean>;
  allowCitizenWithdrawal: boolean;
}
