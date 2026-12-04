# API Contract (`/api/v1`)

All responses follow a consistent envelope:
- Success: `{ "success": true, "data": ..., "meta": ... }`
- Error: `{ "success": false, "message": "...", "code": "...", "errors": [...], "correlationId": "..." }`

## Health
- `GET /api/v1/health` — Public. Returns application status, MongoDB connection state, and UTC timestamp.

## Auth (`/api/v1/auth`)
- `POST /api/v1/auth/register` — Public. Body: `{ name, email, password, wardPreference? }`. Forces `role: "citizen"`. Returns `{ token, user }` (201).
- `POST /api/v1/auth/login` — Public (rate-limited). Body: `{ email, password }`. Sets `httpOnly` cookie + returns `{ token, user }` (200). Generic error on bad credentials (401).
- `POST /api/v1/auth/logout` — Authenticated. Revokes current token (`jti` denylist / clears cookie) (200).
- `GET /api/v1/auth/me` — Authenticated. Returns sanitized current user profile (200).
- `POST /api/v1/auth/forgot-password` — Public (rate-limited). Body: `{ email }`. Always returns 200 non-disclosing message.
- `POST /api/v1/auth/reset-password` — Public. Body: `{ token, newPassword }`. Single-use time-limited reset (200).
- `POST /api/v1/auth/staff` — `admin` only. Provision staff user (`admin`, `department_officer`, `field_worker`, `operations_lead`, `auditor`) with optional `departmentScope`. Audited (`ROLE_CHANGED` / `STAFF_PROVISIONED`). (201).
- `PATCH /api/v1/auth/users/:id/role` — `admin` only. Update staff role/scope/active state. Audited. (200).
- `POST /api/v1/auth/demo-switch` — **Dev-only** (`NODE_ENV=development && ALLOW_DEMO_SWITCH=true`). Disabled (404/403) in production.

## Citizen Profile (`/api/v1/users`)
- `PATCH /api/v1/users/me` — Authenticated. Body: `{ name?, wardPreference?, emailNotificationsEnabled? }`. Rejects `role`, `id`, `email` edits (400/403). Audited (`PROFILE_UPDATED`). (200).
- `GET /api/v1/users/field-workers` — `admin`, `department_officer`, `operations_lead`. Lists active field workers (scoped to officer's department if `department_officer`). (200).

## Complaints & Citizen Actions (`/api/v1/cases`)
- `POST /api/v1/cases` — Authenticated (`citizen` or authorized user). Supports `Idempotency-Key` header or `idempotencyKey` body. Body: `{ category, ward, title, description, address, coordinates?, locationPrecision?, attachmentId? }`. Runs advisory duplicate check, generates `NGP-XXXX-DDDD` refId, logs audit & notification. (201, or 200 on idempotent replay).
- `GET /api/v1/cases` — Authenticated. Scope-filtered automatically by role:
  - `citizen`: only `citizenId === req.user.id` (strips `internalNotes`)
  - `department_officer`: only `department === req.user.departmentScope`
  - `field_worker`: only `assignedWorkerId === req.user.id` (returns minimal task fields, omits `citizenEmail`/unrelated PII)
  - `admin`, `operations_lead`, `auditor`: pilot-wide scope.
  - Query params: `status`, `category`, `ward`, `q`, `tab`, `from`, `to`, `page`, `limit`.
- `GET /api/v1/cases/:refId` — Authenticated + object-level ownership/scope check (returns 403/404 without leaking other citizens' existence). Strips `internalNotes` for `citizen` and `field_worker`. (200).
- `POST /api/v1/cases/:refId/clarification` — `citizen` (owner only) when status is `info_requested`. Body: `{ clarificationText }`. Transitions to `under_triage`. (200).
- `POST /api/v1/cases/:refId/withdraw` — `citizen` (owner only) when `serviceConfig.allowCitizenWithdrawal === true` and status before field work (`submitted`, `under_triage`, `info_requested`, `assigned`). Body: `{ reason }`. Transitions to `withdrawn`. (200).
- `POST /api/v1/cases/:refId/feedback` — `citizen` (owner only) when status is `resolved`. Body: `{ rating: 'helpful' | 'needs_followup', comment? }`. (200).

## Admin Triage (`/api/v1/cases/:refId/...`)
- `POST /api/v1/cases/:refId/duplicate-decision` — `admin`, `operations_lead`. Body: `{ outcome: 'linked' | 'unrelated' }`. Updates `duplicateSuggestion` and logs audit/history. (200).
- `POST /api/v1/cases/:refId/assign-department` — `admin`, `operations_lead`. Body: `{ department, priority, internalNote?, citizenUpdate? }`. Transitions to `assigned`, queues notification, logs audit. (200).
- `POST /api/v1/cases/:refId/request-info` — `admin`, `operations_lead`. Body: `{ citizenUpdate, internalNote? }`. Requires `citizenUpdate`. Transitions to `info_requested`. (200).
- `POST /api/v1/cases/:refId/reject` — `admin`, `operations_lead`. Body: `{ citizenUpdate, internalNote? }`. Requires `citizenUpdate`. Transitions to `rejected`. (200).
- `POST /api/v1/cases/:refId/reopen` — `admin`, `operations_lead`. Body: `{ reason }`. Valid only from `resolved`. Transitions to `under_triage`. (200).
- `POST /api/v1/cases/:refId/notes` — `admin`, `department_officer`, `operations_lead`. Body: `{ note }`. Appends staff-only internal note. (201).

## Department & Field Operations (`/api/v1/cases/:refId/...`)
- `POST /api/v1/cases/:refId/assign-worker` — `department_officer` (same department) or `admin`. Body: `{ workerId }`. Verifies active eligible worker in department scope. (200).
- `POST /api/v1/cases/:refId/start-work` — `field_worker` (assigned worker only). Transitions `assigned` → `in_progress`. (200).
- `POST /api/v1/cases/:refId/field-evidence` — `field_worker` (assigned worker only). Body: `{ workerNote, attachmentId }`. Transitions `in_progress` → `pending_verification`. (200).
- `POST /api/v1/cases/:refId/verify` — `department_officer` (same department) or `admin`. Body: `{ outcome: 'resolved' | 'returned', closureNote }`. Checks category-required resolution evidence when `outcome === 'resolved'`. (200).

## Attachments (`/api/v1/attachments`)
- `POST /api/v1/attachments` — Authenticated (`citizen` for submission, `field_worker`/`department_officer` for resolution). `multipart/form-data` (`file`, `kind`: `submission` | `resolution`, `caption?`). Validates MIME (`image/jpeg`, `image/png`) + magic bytes + max 5 MB. Returns attachment metadata + `id`. (201).
- `GET /api/v1/attachments/:id/file` — Authenticated + case/scope authorization check. Streams private file with `X-Content-Type-Options: nosniff`. (200).

## Operations, Notifications, Audit & Config
- `GET /api/v1/operations/metrics` — `operations_lead`, `admin`, `department_officer` (dept-scoped for officer). Query: `period`, `department?`. Returns reconciled KPIs, ageing bands, department breakdown. (200).
- `GET /api/v1/operations/export` — `operations_lead`, `admin`. Exports PII-free aggregate CSV (`text/csv`). Audited (`REPORT_EXPORTED`). (200).
- `GET /api/v1/notifications` — `operations_lead`, `admin`. Lists notification delivery attempts. (200).
- `POST /api/v1/notifications/:id/retry` — `operations_lead`, `admin`. Retries failed notification and logs `NOTIFICATION_RETRIED`. (200).
- `GET /api/v1/audit-events` — `auditor`, `admin`, `operations_lead`, `department_officer` (scoped). Query: `action`, `q`, `page`, `limit`. Read-only. (200).
- `GET /api/v1/config` — Authenticated (staff/citizen read policy settings). (200).
- `PATCH /api/v1/config` — `admin`, `operations_lead`. Updates `ServiceConfig`. Audited. (200).
