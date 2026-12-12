# DataLeak Radar — Security Model

## 1. Authentication & Session Hardening

- **Password Policy**: Minimum 12 characters, maximum 128 characters, requires uppercase, lowercase, numeric digit, and special character, and rejects leading/trailing whitespace.
- **Password Hashing**: `bcryptjs` (cost factor 12) with per-password cryptographic salt. Non-existent users still incur dummy bcrypt verification to mitigate timing-based account enumeration.
- **Access & Refresh Token Separation**:
  - Access tokens are short-lived JWTs (`15m` default) passed exclusively in `Authorization: Bearer <token>` headers.
  - Refresh tokens are opaque `<sessionId>.<256-bit-secret>` credentials stored in `httpOnly`, `SameSite=Lax` cookies scoped to `/api/v1/auth` and hashed with HMAC-SHA256 before persistence in MongoDB.
- **Refresh Token Rotation & Reuse Detection**:
  Every refresh atomically swaps the stored `refreshTokenHash` using conditional `findOneAndUpdate`. Presenting a stale/replayed refresh token triggers immediate session revocation and an `AuditLog` `TOKEN_REUSE_DETECTED` record.
- **CSRF Mitigation**:
  Cookie-authenticated auth endpoints (`/auth/refresh`, `/auth/logout`) validate `Origin` against `CORS_ORIGINS` and enforce double-submit CSRF verification (`dlr_csrf_token` cookie vs `X-CSRF-Token` header via `crypto.timingSafeEqual`).

## 2. Multi-Tenant Isolation & RBAC

- **Tenant Boundary**:
  Every organization-owned collection stores `organizationId`. Routes targeting organization resources require `requireOrganization` middleware, which verifies both `Organization` (`status: 'ACTIVE'`) and `Membership` (`userId`, `organizationId`, `status: 'ACTIVE'`) in MongoDB before entering controllers.
- **Role Matrix (`@dataleak/shared`)**:
  - `ADMIN`: Full organization permissions (org settings, member management, invitations, sources, scans, findings, incidents, analytics, audit logs).
  - `ANALYST`: Read org/members, manage sources/scans, triage/assign/remediate findings, create/manage incidents, read analytics and audit logs.
  - `DEVELOPER`: Read org/sources/scans/incidents, view assigned findings (`findings:read_assigned`), and submit remediation updates (`findings:remediate`).
  - `VIEWER`: Read-only access across org, sources, scans, findings, incidents, and analytics; denied mutations and audit/member administration.
- **Last-Admin Safeguard**:
  Demoting or removing the final active `ADMIN` of an organization is blocked to prevent orphaned tenants.

## 3. API & Data Protections

- **HTTP Security Headers**: `helmet` configured with `X-Frame-Options: DENY`, strict API CSP (`default-src 'none'`), `Referrer-Policy: no-referrer`, and `X-Powered-By` disabled.
- **Strict CORS**: Explicit origin allowlist (`CORS_ORIGINS`), wildcard `*` rejected by startup environment validation when credentials are enabled.
- **NoSQL Injection & Prototype Pollution Defense**: Recursive request sanitizer removes `$`-prefixed keys, keys containing `.`, and `__proto__`/`constructor`/`prototype` keys across `body`, `params`, and `query`, paired with strict Zod request validation and `mongoose.set('strictQuery', true)`.
- **Rate Limiting**: Configurable general API limiter and stricter authentication endpoint limiter returning structured `429 RATE_LIMITED` envelopes.
- **Secret & Log Hygiene**:
  - `passwordHash`, `Session.refreshTokenHash`, and `Invitation.tokenHash` are excluded from default Mongoose projections (`select: false`).
  - Pino log redaction strips `authorization`, `cookie`, `x-csrf-token`, `set-cookie`, passwords, tokens, and HMAC keys.
  - `AuditLog` service recursively redacts sensitive metadata keys prior to persistence.
  - AES-256-GCM encryption (`encryptSecret` / `decryptSecret`) and finding HMAC fingerprinting (`hmacFindingFingerprint`) rely on external environment keys (`ENCRYPTION_MASTER_KEY`, `HMAC_KEY`) stored outside MongoDB.
- **Upload, Archive & Ingestion Protections**:
  - Multipart uploads enforce `MAX_UPLOAD_SIZE_MB` limits, extension allowlists, MIME checks, magic-byte file signature checks, path-traversal checks, UTF-8/JSON structural validation, and ZIP archive-bomb thresholds (`MAX_UNCOMPRESSED_SIZE_MB`).
  - Uploaded documents and fetched GitHub repository blobs are never executed; document parsers and GitHub tree/blob scanners apply bounded character/file caps and skip binaries and lockfiles.
  - GitHub webhooks verify raw JSON payload bytes (`req.rawBody`) against `GITHUB_WEBHOOK_SECRET` using HMAC-SHA256 and `crypto.timingSafeEqual`.
- **Real-Time Socket.IO Isolation**:
  - Socket handshakes authenticate active JWTs and MongoDB sessions; `org:<organizationId>`, `orguser:<organizationId>:<userId>`, and `scan:<scanId>` room subscriptions verify active `Membership` and resource ownership before joining.
