# Architecture Decision Log

## DEC-001
- **Decision:** Place Express backend in a dedicated `backend/` folder (`backend/src/...`) running independently from the Vite frontend.
- **Why:** Matches the project prompt structure, keeps backend dependencies (`mongoose`, `bcryptjs`, `jsonwebtoken`, `helmet`, `zod`, `multer`) cleanly isolated from `src/`, and avoids modifying the existing frontend.
- **Alternatives considered:** Sharing root `package.json` with a `server/` folder.
- **Impact:** Clean separation of concerns; backend has its own `package.json`, `tests/`, and `.env.example`.
- **Date:** 2026-12-04

## DEC-002
- **Decision:** Use MongoDB + Mongoose ODM with repository abstraction (`MONGODB_URI`).
- **Why:** Required by the PRD ("MERN stack: MongoDB, Express.js, React, Node.js"). Mongoose schemas and direct model queries are in place; repository abstraction and database-independent service testing remain planned work.
- **Alternatives considered:** Direct Mongoose calls in services, or `mongodb-memory-server` (downloads ~100MB binary).
- **Impact:** Runtime requires MongoDB. Current tests avoid DB calls; persistence and workflow integration still need verification against a MongoDB test instance.
- **Date:** 2026-12-04

## DEC-003
- **Decision:** Use stateless JWT (`httpOnly` cookie + Bearer header support) with a `RevokedToken` (`jti`) denylist for explicit logout and strict `bcryptjs` password verification; gate quick demo role switching behind `NODE_ENV=development && ALLOW_DEMO_SWITCH=true`.
- **Why:** Resolves the conflict between PRD `FR-AUTH-02/04` (real authentication, admin-provisioned staff, logout invalidation) and the frontend's demo persona switcher.
- **Alternatives considered:** Server-side Express sessions in MongoStore; removing demo switch entirely.
- **Impact:** API authentication uses JWT and RBAC. The dev-only demo-switch endpoint is not implemented; the existing frontend persona switch remains local-only.
- **Date:** 2026-12-04

## DEC-004
- **Decision:** Store uploaded photographs privately on local disk (`backend/uploads/`) and stream them only through an authenticated, scope-checked endpoint (`GET /api/v1/attachments/:id/file`).
- **Why:** PRD §16 specifies no external object storage vendor is selected yet, and `NFR-SEC-04` prohibits public bucket/static exposure of uploaded evidence.
- **Alternatives considered:** Base64 data URLs in MongoDB documents (bloats DB), or S3/GCS (requires unchosen vendor credentials).
- **Impact:** Current storage uses private local disk; deployment on multiple instances or managed storage requires a storage adapter before scaling out.
- **Date:** 2026-12-04

## DEC-005
- **Decision:** Implement non-blocking email notification adapter with DB-persisted `NotificationEvent` idempotency keys and manual retry.
- **Why:** PRD `FR-NOT-01/02` and `NFR-RES-01` require that email outages never roll back complaint mutations and duplicate notifications are prevented.
- **Alternatives considered:** Synchronous SMTP calls in controllers.
- **Impact:** Case updates always succeed; failed notifications are visible in Ops dashboard and retriable.
- **Date:** 2026-12-04

## DEC-006
- **Decision:** Use JavaScript ES Modules (`"type": "module"`) in `backend/` with Node.js built-in test runner (`node --test`) + `supertest`.
- **Why:** Aligns with root project's ESM setup and uses Node's built-in test runner for the initial offline contract checks.
- **Alternatives considered:** TypeScript compilation step or external test framework.
- **Impact:** Direct Node execution without build latency; current tests use Node's fetch API, with database integration coverage still pending.
- **Date:** 2026-12-04

## DEC-007
- **Decision:** Begin duplicate suggestions with same-ward and same-category active case matching; never auto-link reports.
- **Why:** The current frontend stores coordinates as display strings rather than numeric latitude/longitude, and no geospatial/geocoding provider is selected.
- **Alternatives considered:** Estimating proximity from unstructured address text; introducing an unchosen maps service.
- **Impact:** Suggestions are advisory but do not yet meet proximity matching; add numeric coordinates and a tested distance rule before claiming that part of FR-CASE-06 is complete.
- **Date:** 2026-12-04
