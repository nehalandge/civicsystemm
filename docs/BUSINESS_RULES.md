# Business Rules

Enforced exclusively on the backend (never rely solely on frontend UI checks).

- **BR-001 (Self-Registration Privilege Lock):** Citizen self-registration (`POST /api/v1/auth/register`) always sets `role = 'citizen'`. Any client-supplied `role` or `departmentScope` is ignored/rejected.
- **BR-002 (Staff Provisioning):** Only an authenticated `admin` can create staff accounts or modify user roles/scopes.
- **BR-003 (Citizen Ownership Isolation):** Citizens may only read, clarify, withdraw, or rate their own complaints (`citizenId === req.user.id`). Requests for another citizen's `refId` must be denied without confirming whether that `refId` exists.
- **BR-004 (Non-Sequential Reference IDs):** Every accepted complaint receives a unique non-sequential reference ID (`NGP-XXXX-DDDD`); MongoDB `_id` is never used as a public lookup key.
- **BR-005 (Idempotent Case Creation):** Retrying `POST /api/v1/cases` with the same `idempotencyKey` and user returns the already-created case rather than creating duplicates.
- **BR-006 (Advisory-Only Duplicate Detection):** Proximity/category/ward duplicate matching only attaches a `pending` `duplicateSuggestion` for human review. Reports are never auto-merged or discarded. Confirming `linked` preserves the source case's `refId` and adds a citizen-visible status event.
- **BR-007 (Controlled Lifecycle State Machine):** Only allowed transitions are accepted:
  - `submitted` → `under_triage` | `assigned` | `info_requested` | `rejected` | `withdrawn`
  - `under_triage` → `assigned` | `info_requested` | `rejected` | `withdrawn`
  - `info_requested` → `under_triage` (citizen clarification) | `assigned` | `rejected` | `withdrawn`
  - `assigned` → `in_progress` (field worker) | `assigned` (reassignment) | `withdrawn` (if policy allows)
  - `in_progress` → `pending_verification` (field worker evidence) | `assigned` (reassignment)
  - `pending_verification` → `resolved` | `in_progress` (officer verification/return)
  - `resolved` → `under_triage` (admin reopen with mandatory reason)
- **BR-008 (Mandatory Explanations & Reasons):**
  - `request-info`, `reject`, `reopen`, `withdraw`, and `verify (resolved)` require a non-empty citizen-visible explanation/reason.
  - `internalNotes` are strictly staff-only and stripped from citizen and field-worker responses and emails.
- **BR-009 (Department & Worker Scope):**
  - `department_officer` can only view, assign workers, and verify cases in their `departmentScope`.
  - Only active `field_worker` accounts belonging to the case's assigned `department` can be assigned.
  - `field_worker` can only view and update cases assigned to them, without unrelated citizen email/account PII.
- **BR-010 (Category Evidence Requirement):** Resolving a case (`outcome: 'resolved'`) is blocked if `serviceConfig.requireEvidenceByCategory[case.category]` is `true` and no `resolutionAttachment` exists.
- **BR-011 (Non-Blocking Idempotent Notifications):** Email delivery failures are logged in `NotificationEvent` (`outcome: 'failed'`) and never roll back case updates. Repeated notifications for the same `idempotencyKey` are suppressed.
- **BR-012 (PII-Free Exports & Analytics):** Aggregate reports/CSV exports exclude citizen names, emails, and exact personal identifiers.
