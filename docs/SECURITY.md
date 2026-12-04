# Security Controls

- **Authentication:** JWT signed with `JWT_SECRET` (`HS256`), short expiry (`JWT_EXPIRES_IN`, default `8h`), transmitted via `httpOnly; SameSite=Lax` cookie and/or `Authorization: Bearer <token>`. Explicit logout writes `jti` to `RevokedToken`.
- **Password Hashing:** `bcryptjs` with cost factor 12 (`SALT_ROUNDS = 12`). `passwordHash` has `select: false` on Mongoose schema and is stripped from all serializers.
- **Brute-Force Protection:** Per-account lockout (`failedLoginAttempts >= 5` → 30s+ lock) plus IP-based rate limiting via `express-rate-limit` on `/api/v1/auth/*` and public endpoints. Failed logins emit `AUTH_FAILED` audit events without revealing email existence.
- **Authorization (RBAC + Scope):** Every protected route verifies `req.user` from JWT, role membership, and record-level scope (citizen ownership, `departmentScope`, or `assignedWorkerId`). Unauthorized attempts emit `AUTHORIZATION_DENIED` logs/events and return `403`/`404` without leaking protected record existence.
- **Input & Query Safety:** Strict Zod schema validation on `body`, `params`, and `query`; `express.json({ limit: '1mb' })`; NoSQL injection mitigation (reject `$`-prefixed keys / sanitize input); `helmet()` security headers; strict `CORS_ORIGIN` allowlist.
- **File Upload Security:** Multipart uploads restricted to `image/jpeg` and `image/png` (verified by both MIME type and file magic bytes `FFD8FF` / `89504E47`), max `5 MB`, stored outside web root in `backend/uploads/` with UUID filenames, served with `Content-Disposition: inline` and `X-Content-Type-Options: nosniff` only after authorization check.
- **Secrets & Error Leakage:** Never hardcode secrets; never expose `passwordHash`, `JWT_SECRET`, `MONGODB_URI`, or stack traces in API responses or logs.
