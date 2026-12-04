# Backend Implementation TODO

- [x] Persistent AI context system (`/docs`)
- [ ] Backend folder structure, `package.json`, `.env.example`, config & logger
- [ ] Mongoose models & repositories (`User`, `ComplaintCase`, `Attachment`, `AuditEvent`, `NotificationEvent`, `ServiceConfig`, `IdempotencyRecord`, `RevokedToken`, `PasswordResetToken`)
- [ ] Seed script for Nagpur pilot users, cases, audit events, notifications, and service config
- [ ] Centralized error handler, correlation IDs, rate limiting, security headers & Zod validation middleware
- [ ] Auth & user profile module (register, login, logout, forgot/reset password, staff provisioning, profile update)
- [ ] Private attachment upload & authorized streaming module
- [ ] Complaint intake, citizen tracking, clarification, withdrawal & feedback module
- [ ] Admin triage, duplicate review, assignment, reject, info-request & reopen module
- [ ] Department queue, worker assignment, field progress, evidence & verification module
- [ ] Operations KPIs, PII-free CSV export, notifications/retry, audit log & service config module
- [ ] Unit & integration test suite (`node --test` + `supertest`)
- [ ] Root `README.md` cleanup and documentation update
