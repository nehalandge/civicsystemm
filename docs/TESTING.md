# Testing Strategy

Tests run under `backend/tests/` using Node's built-in test runner (`node --test`). The current suite checks pilot enums, declared lifecycle transitions, standard errors/correlation IDs, anonymous access denial, and rejection of a client-supplied registration role. These checks do not yet exercise database-backed routes or full role isolation; those need a MongoDB integration test setup.

## Test Coverage Priorities
1. **Unit & Service Tests (`tests/unit/`):**
   - State machine transition validation (valid vs invalid transitions).
   - Reference ID generation uniqueness & non-sequential format.
   - Duplicate candidate matching & human-only linking rules.
   - Password hashing & JWT token/revocation utilities.
2. **API / Integration Tests (`tests/integration/`):**
   - **Authentication (`FR-AUTH-01..05`):** registration role lock, duplicate email rejection, non-disclosing login failure, rate-limit/lockout, logout token invalidation, password reset flow, admin-only staff provisioning.
   - **Authorization & Scope (`FR-SEC-01`):** horizontal escalation (citizen B reading/modifying citizen A's case denied), vertical escalation (citizen accessing admin triage/audit/ops denied), cross-department officer isolation, field worker minimal-PII view.
   - **Complaints & Lifecycle (`FR-CASE-*`, `FR-ADM-*`, `FR-OPS-*`):** idempotent submission, clarification loop, withdrawal before work vs blocked during work, duplicate link/dismiss, department & worker assignment, field start + evidence + officer verify/return, mandatory photo evidence enforcement, reopen with mandatory reason.
   - **Notifications, Operations & Audit (`FR-NOT-*`, `FR-REP-*`, `FR-AUD-*`):** notification idempotency, retry, PII-free CSV export, append-only audit trail integrity.
