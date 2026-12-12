# DataLeak Radar — System Architecture (JavaScript Edition)

## 1. Product Overview

**DataLeak Radar** is an enterprise sensitive-data exposure detection and monitoring SaaS platform built with the MERN stack (JavaScript ES6+), Redis, BullMQ, and Socket.IO.

### Core Product Principle

Detection of sensitive information does **not** automatically indicate a data breach. DataLeak Radar enforces strict separation across four classification states:

1. **Detected** (`DETECTED`) — pattern/contextual match identified.
2. **Potentially Exposed** (`POTENTIALLY_EXPOSED`) — exposure surface identified without external verification.
3. **Verified Exposure** (`VERIFIED_EXPOSURE`) — exposure independently confirmed by an authorized analyst.
4. **Confirmed Incident** (`CONFIRMED_INCIDENT`) — escalated and tracked inside Incident Center.

---

## 2. Monorepo Topology

```text
dataleak-radar/
  apps/
    api/        # Express + JavaScript ES6+ REST API, auth, RBAC, tenant isolation
    web/        # React + Vite + Tailwind CSS + JSX console
    worker/     # BullMQ background scanning & detection worker (Phase 3+)
  packages/
    shared/     # Shared RBAC matrix, domain constants, Zod validation schemas, utilities
  docs/         # Architecture, API specification, and security model
```

---

## 3. Phase 1 Foundation Architecture

```text
+-----------------------+          HTTPS / JSON + Cookies         +----------------------------------+
|   React + Vite Web    | <-------------------------------------> |      Express API (@dataleak/api) |
|   (@dataleak/web)     |   Authorization: Bearer <accessToken>   |                                  |
+-----------------------+   dlr_refresh_token (httpOnly)          | - Helmet + CORS + Request ID     |
                            dlr_csrf_token + X-CSRF-Token         | - Input Sanitizer + Zod Validate |
                                                                  | - Rate Limiter                   |
                                                                  | - Auth + Session Verification    |
                                                                  | - Tenant Isolation + RBAC        |
                                                                  +--------+----------------+--------+
                                                                           |                |
                                                              Mongoose     |                | ioredis
                                                                           v                v
                                                                  +----------------+  +-------------+
                                                                  | MongoDB Atlas  |  |    Redis    |
                                                                  | (Collections & |  | (Health &   |
                                                                  |  Compound Idx) |  | BullMQ Base)|
                                                                  +----------------+  +-------------+
```

### Key Architectural Decisions

1. **Pure JavaScript ES6+ Across the Stack**:
   All packages (`@dataleak/shared`, `@dataleak/api`, `@dataleak/web`) use standard ES modules (`"type": "module"`), JSX for React components, JSDoc where helpful, and Zod for runtime schema validation.
2. **Shared Contract First (`@dataleak/shared`)**:
   RBAC roles, permission strings, Zod schemas, and domain constants are defined once in `@dataleak/shared` and consumed directly by `@dataleak/api` and `@dataleak/web`.
3. **Stateful Sessions + Short-Lived JWT Access Tokens**:
   Access tokens (15m default) carry `sub`, `sid`, and `orgId`, while `requireAuth` validates active `Session` and `User` records in MongoDB. Revoking a session on logout or token-reuse detection takes effect immediately.
4. **Organization-Based Multi-Tenancy**:
   Every organization-owned collection (`Membership`, `Invitation`, `AuditLog`, and later collections) stores `organizationId` and enforces membership + role checks in backend middleware (`requireOrganization`, `requirePermissions`).
5. **Append-Only Security Audit Trail**:
   Authentication attempts, session rotations, token reuse detections, organization creation/switching, membership changes, invitations, and RBAC denials are persisted in `AuditLog` with automated sensitive-key metadata redaction.

---

## 4. Planned Phase Progression

- **Phase 1 (Current)**: TypeScript-to-JavaScript migration, monorepo setup, Vite + React + Tailwind foundation, Express API, MongoDB Atlas + Redis config, auth, organizations, RBAC, audit logging, and unit/integration tests.
- **Phase 2**: Complete cybersecurity design system, responsive application shell, auth pages, and all core UI modules.
- **Phase 3**: Secure document uploads (PDF, DOCX, XLSX, CSV, TXT, JSON), parsers, BullMQ worker (`apps/worker`), and Socket.IO scan progress.
- **Phase 4**: Modular detection engine, entropy/regex/contextual checks, false-positive suppression, redaction, HMAC fingerprinting, deduplication, and explainable risk scoring.
- **Phase 5**: Incident Center, finding linkage, investigation notes, status transitions, and remediation tracking.
- **Phase 6**: Least-privilege GitHub integration, encrypted tokens, webhook verification, and repository scanning.
- **Phase 7**: Real MongoDB aggregation analytics, Recharts visualizations, real-time notifications, and Audit Log UI.
- **Phase 8**: Full-stack integration, tenant-isolation, and security regression testing plus production build verification.
