# Input Validation Rules

All untrusted inputs (`body`, `params`, `query`) are validated via Zod schemas in `backend/src/validators/`.

- **Auth:**
  - `name`: string, trimmed, 2–120 chars.
  - `email`: valid email format, lowercased, max 254 chars.
  - `password`: min 6 chars (min 8 recommended for staff provisioning), max 128 chars.
  - `role` (admin provisioning only): enum of valid `UserRole`.
- **Profile Update (`PATCH /api/v1/users/me`):**
  - Only `name` (2–120), `wardPreference` (enum of 4 `PilotWard`), `emailNotificationsEnabled` (boolean) accepted; unknown/protected keys (`role`, `id`, `email`, `verified`) rejected.
- **Complaint Submission (`POST /api/v1/cases`):**
  - `category`: enum (`Roads & Potholes`, `Stormwater & Drainage`, `Streetlights`, `Solid Waste`).
  - `ward`: enum (`Ward 14 · Dharampeth`, `Ward 18 · Sitabuldi`, `Ward 22 · Sadar`, `Ward 09 · Civil Lines`).
  - `title`: string, 3–140 chars.
  - `description`: string, 5–1000 chars (matches `ReportIssue.tsx` `maxLength={1000}`).
  - `address`: string, 3–300 chars.
  - `coordinates`: optional string, max 80 chars.
  - `locationPrecision`: enum (`GPS pin (verified)`, `User-provided landmark`).
  - `idempotencyKey`: string, 4–128 chars (body or `Idempotency-Key` header).
- **Workflow Actions:**
  - `triageAssign`: valid `department` enum, valid `priority` enum, optional `internalNote` (max 1000), optional `citizenUpdate` (max 1000).
  - `triageRequestInfo` / `triageReject`: mandatory non-empty `citizenUpdate` (3–1000 chars), optional `internalNote`.
  - `reopenCase` / `withdrawComplaint`: mandatory non-empty `reason` (3–500 chars).
  - `verifyAndCloseCase`: `outcome` in `['resolved', 'returned']`; mandatory `closureNote` (3–1000 chars) for `resolved`.
  - `submitFieldEvidence`: mandatory `workerNote` (3–1000 chars) and `attachmentId`.
- **Attachments:**
  - `image/jpeg` or `image/png`, verified magic bytes, size `<= 5 MB`.
