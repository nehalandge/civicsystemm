# Deployment & Environment

## Environment Variables (`backend/.env.example`)
- `NODE_ENV`: `development` | `production` | `test`
- `PORT`: API port (default `4000`)
- `MONGODB_URI`: MongoDB connection string (e.g., `mongodb://127.0.0.1:27017/nagpur_civic`)
- `JWT_SECRET`: Strong random secret (min 32 chars in production)
- `JWT_EXPIRES_IN`: Token lifetime (default `8h`)
- `CORS_ORIGIN`: Allowed frontend origin (e.g., `http://localhost:3000`)
- `UPLOAD_DIR`: Private attachment storage path (default `./uploads`)
- `MAX_UPLOAD_MB`: Max attachment size in MB (default `5`)
- `AUTH_RATE_LIMIT_MAX`: Max auth attempts per window (default `20`)
- `ALLOW_DEMO_SWITCH`: `false` in production; `true` only for local dev demos
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`: Optional SMTP config for email delivery

## Commands (inside `backend/`)
- Install: `npm install`
- Seed pilot data: `npm run seed`
- Development: `npm run dev`
- Production start: `npm start`
- Tests: `npm test`

## Health & Monitoring
- `GET /api/v1/health` returns `{ status: "ok", db: "connected" | "disconnected", timestampIst }`.
- Structured JSON logs include `correlationId`, `method`, `path`, `statusCode`, `durationMs` (no PII/secrets).
