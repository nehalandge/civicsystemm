# Error Handling Standard

All errors flow through centralized `AppError` classes and `middlewares/errorHandler.js`.

## Standard Error Payload
```json
{
  "success": false,
  "message": "Human-readable plain-language message",
  "code": "VALIDATION_ERROR",
  "errors": [],
  "correlationId": "corr-a1b2c3"
}
```

## Standard Error Codes & Status Mapping
- `VALIDATION_ERROR` (`400`) — Invalid payload, query, or route params (includes field-level `errors[]`).
- `UNAUTHENTICATED` (`401`) — Missing, expired, or revoked token; invalid login credentials.
- `FORBIDDEN` (`403`) — Authenticated user lacks required role or record/department scope.
- `NOT_FOUND` (`404`) — Resource does not exist (or hidden for unauthorized ownership lookup).
- `CONFLICT` (`409`) — Duplicate email registration or invalid state transition.
- `UNPROCESSABLE_ENTITY` (`422`) — Business rule failure (e.g., missing mandatory resolution photo).
- `RATE_LIMITED` (`429`) — Auth/API rate limit or temporary login lockout exceeded.
- `INTERNAL_ERROR` (`500`) — Unhandled error; logs full details internally with `correlationId` and returns generic message without stack traces in production.
