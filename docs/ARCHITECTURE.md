# Backend Architecture

> Note: No pre-existing architecture diagram file was present in the repository; this architecture is derived directly from the PRD's MERN constraint, NFRs, and the existing React frontend flows.

## System Components
- **Frontend (`src/`):** Existing React + Vite SPA (currently untouched, using `localStorage` until future integration).
- **Backend (`backend/`):** Node.js + Express REST API serving `/api/v1/*`.
- **Database:** MongoDB via Mongoose ODM (`users`, `complaints`, `attachments`, `audit_events`, `notification_events`, `service_configs`, `idempotency_records`, `password_reset_tokens`).
- **Storage:** Private local filesystem (`backend/uploads/`) for uploaded JPG/PNG evidence photos, served exclusively through authenticated/authorized `/api/v1/attachments/:id/file` endpoints.
- **Email Service:** Pluggable notification transport (`integrations/emailClient.js`) supporting SMTP via Nodemailer when configured, or deterministic queued/simulated delivery with retry tracking when SMTP credentials are absent.
- **Logging & Observability:** Structured JSON request/error logging with `X-Correlation-Id` propagation and PII redaction.

## Request Lifecycle
```text
Client / Frontend
   ↓  (HTTPS, JSON / multipart)
Express App (helmet, cors, correlationId, requestLogger)
   ↓
Rate Limiter (auth & public endpoints)
   ↓
Route (/api/v1/...)
   ↓
Middleware (authenticate, authorizeRoles, validateRequest)
   ↓
Controller (HTTP req/res mapping, status codes)
   ↓
Service (business rules, state transitions, scope checks, idempotency, audit/notification emission)
   ↓
Repository (Mongoose queries, projections, pagination)
   ↓
MongoDB
```

## Current Implementation Shape
- `backend/src/routes.js` currently contains endpoint handlers and some business logic in one module; controller/service/repository separation remains TODO.
- `backend/src/models.js` defines Mongoose schemas and indexes.
- `backend/src/middleware.js` handles JWT auth, role checks, request field allowlists, correlation IDs, and audit writes.
- `backend/src/app.js` configures Express security middleware and the shared error response.
- `backend/src/integrations/` contains the SMTP adapter. Uploads are private and streamed only after case-scope checks.
- Request bodies use per-route field allowlists and field checks; broad Zod schemas and complete query validation are not yet implemented.
