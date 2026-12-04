# Smart Civic Issue Reporting System

Nagpur civic pilot frontend and REST API for citizen reports, municipal triage, field work, and audit tracking.

## Stack

- Frontend: React, TypeScript, Vite
- Backend: Node.js 20+, Express, MongoDB, Mongoose

## Run locally

1. Install frontend packages with `npm install` and start the UI with `npm run dev`.
2. In `backend/`, install packages with `npm install`.
3. Copy `backend/.env.example` to `backend/.env`; set `MONGODB_URI` and a private `JWT_SECRET`.
4. Start MongoDB, then run `npm run seed` once in `backend/`.
5. Start the API with `npm run dev` in `backend/` (port 4000 by default).

Set `BOOTSTRAP_ADMIN_EMAIL` and `BOOTSTRAP_ADMIN_PASSWORD` only for the first seed run to create the first administrator. Do not use demo credentials in production. Configure SMTP to send account reset and case update emails.

The API contract, requirements, deployment notes, and implementation status are in [`docs/CONTEXT.md`](docs/CONTEXT.md). The frontend remains a local-storage prototype and is not yet wired to the API.
