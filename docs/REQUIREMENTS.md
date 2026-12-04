# Backend Requirements

> Status remains **Pending** until the requirement has database-backed integration coverage; route presence alone does not count as completion. See `/docs/TODO.md` for implementation and verification gaps.

Derived from `public/assets/aistudio/Smart_Civic_Issue_Reporting_System_PRD_f06c902d.pdf` (v1.0) and existing frontend (`src/types/civic.ts`, `src/context/CivicContext.tsx`).

## Authentication & Account
- **REQ-001** (`FR-AUTH-01`, P0): Citizen registration with name, unique email, password; records verification state; rejects duplicate emails safely. Status: Pending.
- **REQ-002** (`FR-AUTH-02`, P0): Sign in and sign out; invalid credentials do not disclose account existence; logout invalidates active token/session. Status: Pending.
- **REQ-003** (`FR-AUTH-03`, P1): Password reset request via single-use time-limited token; non-disclosing response. Status: Pending.
- **REQ-004** (`FR-AUTH-04`, P0): Staff accounts and roles provisioned only by authorized admin; self-registration always forces `citizen` role; role changes audited. Status: Pending.
- **REQ-005** (`FR-AUTH-05`, P0): Session expiry enforcement and auth rate limiting / lockout with audit logging. Status: Pending.

## Citizen Profile & Complaint Submission
- **REQ-006** (`FR-CIT-01`, P1): Citizen view/update permitted profile fields (`name`, `wardPreference`, `emailNotificationsEnabled`); `id`, `email`, `role` immutable by citizen. Status: Pending.
- **REQ-007** (`FR-CASE-01`, P0): Submit complaint with `category`, `ward`, `title`, `description`, `address`; idempotency key prevents duplicate creation on retry. Status: Pending.
- **REQ-008** (`FR-CASE-02`, P0): Upload photo attachment (JPG/PNG, max 5 MB), validated and stored privately; upload failure prevents partial case creation. Status: Pending.
- **REQ-009** (`FR-CASE-03`, P0): Store coordinates + `locationPrecision` (`GPS pin (verified)` or `User-provided landmark`) with manual text fallback. Status: Pending.
- **REQ-010** (`FR-CASE-05`, P0): Generate non-sequential, non-guessable public reference ID (`NGP-XXXX-DDDD`); never expose sequential DB IDs. Status: Pending.
- **REQ-011** (`FR-CASE-06`, P0): Advisory proximity/category/ward duplicate check on submission; surfaces candidates to reviewers without auto-merging or discarding. Status: Pending.
- **REQ-012** (`FR-CASE-07`, P0): Citizen views only own complaints with status/search/date filtering. Status: Pending.
- **REQ-013** (`FR-CASE-08`, P0): Citizen views chronological public `statusHistory` with timestamps and plain-language explanations; `internalNotes` are stripped. Status: Pending.
- **REQ-014** (`FR-CASE-09`, P2 / Implemented in Frontend): Citizen can withdraw a report before field work begins when `serviceConfig.allowCitizenWithdrawal` is true, with mandatory reason. Status: Pending.
- **REQ-015** (`FR-ADM-02` citizen loop, P0): Citizen can submit clarification when case status is `info_requested`, returning case to `under_triage`. Status: Pending.
- **REQ-016** (`PRD §20.2`, P1 / Implemented in Frontend): Citizen can submit post-resolution feedback (`helpful` | `needs_followup`, optional comment) on own `resolved` cases. Status: Pending.

## Admin Triage & Case Management
- **REQ-017** (`FR-ADM-01`, P0): Admin/Ops Lead search and filter pilot-wide cases (tab/status, category, ward, keyword, pagination). Status: Pending.
- **REQ-018** (`FR-ADM-02`, P0): Admin can request info (`info_requested`) or reject (`rejected`) with mandatory citizen-visible explanation and optional internal note. Status: Pending.
- **REQ-019** (`FR-ADM-03/04`, P0): Admin assigns/reassigns department, ward, and operational priority with timestamped history and audit trail. Status: Pending.
- **REQ-020** (`FR-ADM-05`, P0): Admin confirms or dismisses advisory duplicate link (`linked` / `unrelated`) with audit trail and citizen-visible status event on link. Status: Pending.
- **REQ-021** (`FR-ADM-06`, P0): Internal staff notes stored separately from public timeline and never returned to citizens or notifications. Status: Pending.
- **REQ-022** (`FR-ADM-07`, P1): Authorized admin/ops lead can update `ServiceConfig` (triage window, resolution target, evidence-by-category rules, withdrawal policy), audited. Status: Pending.
- **REQ-023** (`FR-ADM-08`, P1): Admin can reopen a `resolved` case with mandatory reason. Status: Pending.

## Department & Field Operations
- **REQ-024** (`FR-OPS-01`, P0): Department officer views and filters only cases assigned to their `departmentScope` (cross-department access denied). Status: Pending.
- **REQ-025** (`FR-OPS-02`, P0): Department officer assigns/reassigns active eligible field worker within department scope; assignment audited. Status: Pending.
- **REQ-026** (`FR-OPS-03`, P0): Field worker views only assigned tasks with minimum task details and location (unrelated citizen PII omitted). Status: Pending.
- **REQ-027** (`FR-OPS-04`, P0): Field worker transitions `assigned` → `in_progress` with validated lifecycle transition. Status: Pending.
- **REQ-028** (`FR-OPS-05`, P0): Field worker submits completion note and resolution photograph (`in_progress` → `pending_verification`). Status: Pending.
- **REQ-029** (`FR-OPS-06`, P0): Department officer verifies completion (`pending_verification` → `resolved`) with mandatory closure note and category-required photo check, or returns for rework (`pending_verification` → `in_progress`). Status: Pending.

## Notifications, Reporting, Audit & Platform Controls
- **REQ-030** (`FR-NOT-01/02`, P0): Non-blocking email notification attempts on submission, assignment, info request, rejection, and resolution with idempotency keys and manual retry endpoint. Status: Pending.
- **REQ-031** (`FR-REP-01/02`, P0/P1): Operations dashboard aggregate KPIs, ageing bands, department breakdown, drill-down, and PII-free CSV export (audited). Status: Pending.
- **REQ-032** (`FR-AUD-01`, P0): Append-only audit log for auth, role changes, case lifecycle, duplicates, config updates, exports, and notification retries; read-only search API for authorized staff/auditors. Status: Pending.
- **REQ-033** (`FR-SEC-01`, P0): Role- and scope-based enforcement on all protected routes; private authorized attachment serving. Status: Pending.
- **REQ-034** (`FR-PLAT-02`, P1): `/api/v1/health` operational health check with DB status and correlation IDs. Status: Pending.
