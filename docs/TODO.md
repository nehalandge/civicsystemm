# Backend Implementation TODO

- [x] Persistent AI context system (`/docs`)
- [x] Backend package, configuration, Express bootstrap, shared errors and correlation IDs
- [x] MongoDB/Mongoose schemas and core auth, case, audit, notification, attachment and config endpoints
- [x] Auth, citizen case lifecycle, triage, worker assignment, evidence, operations and audit route foundations
- [x] Private image upload and authorized file streaming
- [x] Root README cleanup and local setup documentation
- [ ] Split route logic into controller/service/repository modules; validate all query and action schemas
- [ ] Complete notification retry delivery, SMTP outage queue processing and delivery observability
- [ ] Implement production-grade duplicate proximity matching and complete operations ageing metrics
- [ ] Add integration tests with MongoDB and verify every role/scope and workflow action
- [ ] Add database-backed audit immutability enforcement and multi-instance rate limiting
- [ ] Wire the existing frontend to the API and replace local-storage demo auth
- [x] Add the guarded development-only demo persona switch endpoint documented in the API contract
- [ ] Review production configuration (TLS, secrets, SMTP, storage, backups, monitoring)
