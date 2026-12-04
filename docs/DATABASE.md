# Database Design (MongoDB / Mongoose)

## Collections & Key Fields

### 1. `users` (`User`)
- `_id`: ObjectId
- `publicId`: String (unique, e.g., `usr-cit-...`, preserves frontend ID compatibility)
- `name`: String (required, 2..120)
- `initials`: String (required)
- `email`: String (required, unique, lowercase, trimmed)
- `passwordHash`: String (required, `select: false`)
- `role`: Enum (`citizen`, `admin`, `department_officer`, `field_worker`, `operations_lead`, `auditor`), default `citizen`
- `verified`: Boolean (default `true` on verified email registration; `false` until verified if verification flow used)
- `active`: Boolean (default `true`)
- `departmentScope`: Enum (`Stormwater & Drainage`, `Roads & Engineering`, `Electrical / Streetlights`, `Solid Waste Management`), optional
- `wardPreference`: Enum (`Ward 14 · Dharampeth`, `Ward 18 · Sitabuldi`, `Ward 22 · Sadar`, `Ward 09 · Civil Lines`), optional
- `emailNotificationsEnabled`: Boolean (default `true`)
- `failedLoginAttempts`: Number (default `0`)
- `lockUntil`: Date | null
- `timestamps`: `createdAt`, `updatedAt`
- **Indexes:** `{ email: 1 }` (unique), `{ role: 1, departmentScope: 1, active: 1 }`, `{ publicId: 1 }` (unique).

### 2. `complaints` (`ComplaintCase`)
- `_id`: ObjectId
- `refId`: String (unique, non-sequential `NGP-XXXX-DDDD`)
- `citizenId`: ObjectId ref `User` (indexed)
- `citizenPublicId`: String
- `citizenName`: String (omitted in field_worker / aggregate views)
- `category`: Enum (`Roads & Potholes`, `Stormwater & Drainage`, `Streetlights`, `Solid Waste`)
- `ward`: Enum (4 pilot wards)
- `wardShort`: String
- `title`: String (required, max 140)
- `description`: String (required, max 2000)
- `address`: String (required, max 300)
- `coordinates`: String
- `locationPrecision`: Enum (`GPS pin (verified)`, `User-provided landmark`)
- `status`: Enum (`submitted`, `under_triage`, `info_requested`, `assigned`, `in_progress`, `pending_verification`, `resolved`, `rejected`, `withdrawn`)
- `priority`: Enum (`High — safety hazard`, `Normal — standard queue`, `Low — minor maintenance`)
- `department`: Enum (4 departments) | null
- `assignedWorkerId`: ObjectId ref `User` | null
- `assignedWorker`: String | null
- `firstReviewedAt`: Date | null
- `resolvedAt`: Date | null
- `submissionAttachment`: Embedded metadata (`attachmentId`, `filename`, `sizeLabel`, `url`, `uploadedAtIst`, `kind`, `caption`)
- `resolutionAttachment`: Embedded metadata
- `fieldWorkerNote`: String
- `duplicateSuggestion`: `{ canonicalRef, canonicalSummary, canonicalDepartment, matchPercent, distanceMeters, decision: 'pending'|'linked'|'unrelated', decidedBy, decidedAt }`
- `statusHistory`: Embedded array of append-only `StatusEvent` subdocuments
- `internalNotes`: Embedded array of staff-only `InternalStaffNote` subdocuments (`select` filtered in citizen/worker DTOs)
- `assignments`: Embedded array of assignment history (`department`, `workerId`, `workerName`, `assignedBy`, `reason`, `assignedAt`)
- `citizenFeedbackRating`: Enum (`helpful`, `needs_followup`) | null
- `citizenFeedbackComment`: String | null
- `deletedAt`: Date | null (soft deletion only via approved retention policy; never physical delete for active auditability)
- `timestamps`: `createdAt`, `updatedAt`
- **Indexes:** `{ refId: 1 }` (unique), `{ citizenId: 1, createdAt: -1 }`, `{ status: 1, ward: 1, category: 1 }`, `{ department: 1, status: 1 }`, `{ assignedWorkerId: 1, status: 1 }`.

### 3. `attachments` (`Attachment`)
- `_id`: ObjectId
- `publicId`: String (unique, `att-...`)
- `uploaderId`: ObjectId ref `User`
- `caseRef`: String (nullable until linked at case creation)
- `kind`: Enum (`submission`, `resolution`)
- `originalFilename`: String
- `storageKey`: String (safe random filename on local private disk)
- `mimeType`: Enum (`image/jpeg`, `image/png`)
- `sizeBytes`: Number
- `sizeLabel`: String
- `caption`: String
- `status`: Enum (`validated`, `quarantined`, `deleted`)
- `timestamps`: `createdAt`, `updatedAt`

### 4. `audit_events` (`AuditEvent`) — Append-Only
- `_id`: ObjectId
- `eventId`: String (unique)
- `action`: Enum (20 `AuditActionType` values + `STAFF_PROVISIONED`, `ROLE_CHANGED`, `CONFIG_UPDATED`)
- `actorId`: String
- `actorName`: String
- `actorRoleLabel`: String
- `objectRef`: String
- `changeSummary`: String
- `reason`: String
- `correlationId`: String
- `timestamp`: Date (server-generated)
- **Rules:** Updates/deletes disallowed at application & schema level (immutable audit trail).
- **Indexes:** `{ timestamp: -1 }`, `{ action: 1, timestamp: -1 }`, `{ objectRef: 1 }`.

### 5. `notification_events` (`NotificationEvent`)
- `_id`: ObjectId
- `notifId`: String (unique)
- `caseRef`: String
- `recipientEmail`: String
- `templateType`: String
- `outcome`: Enum (`queued`, `delivered`, `failed`)
- `retryCount`: Number
- `lastError`: String
- `idempotencyKey`: String (unique)
- `timestamp`: Date
- **Indexes:** `{ idempotencyKey: 1 }` (unique), `{ caseRef: 1, timestamp: -1 }`.

### 6. `service_configs` (`ServiceConfig`)
- Singleton config document (`key: "default"`): `triageWindowHours`, `resolutionTargetHours`, `requireEvidenceByCategory`, `allowCitizenWithdrawal`, `updatedBy`, `updatedAt`.

### 7. `idempotency_records` (`IdempotencyRecord`)
- `key`: String (unique), `userId`: String, `refId`: String, `createdAt`: Date (TTL index 24h).

### 8. `revoked_tokens` (`RevokedToken`) & `password_reset_tokens` (`PasswordResetToken`)
- `RevokedToken`: `jti` (unique), `expiresAt` (TTL index).
- `PasswordResetToken`: `userId`, `tokenHash` (unique), `expiresAt` (TTL index), `usedAt`.
