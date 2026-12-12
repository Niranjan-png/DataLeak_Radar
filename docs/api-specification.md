# DataLeak Radar — API Specification (Phase 1)

Base prefix: `/api/v1`

## Response Envelopes

### Success Response

```json
{
  "success": true,
  "data": {},
  "requestId": "uuid-or-client-request-id"
}
```

### Error Response

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR | UNAUTHORIZED | FORBIDDEN | NOT_FOUND | CONFLICT | RATE_LIMITED | CSRF_VALIDATION_FAILED | INTERNAL_ERROR",
    "message": "Human-readable safe error message",
    "details": [{ "field": "body.email", "message": "Must be a valid email address" }]
  },
  "requestId": "uuid-or-client-request-id"
}
```

---

## Health

### `GET /api/v1/health`

Returns service liveness plus MongoDB and Redis connectivity health.

---

## Authentication

### `GET /api/v1/auth/csrf`

Issues a fresh `dlr_csrf_token` cookie and returns `{ csrfToken }`.

### `POST /api/v1/auth/register`

Creates a user account (and optional initial organization with `ADMIN` membership), creates a rotating refresh session (`dlr_refresh_token` `httpOnly` cookie + `dlr_csrf_token` cookie), and returns `{ accessToken, expiresInSeconds, activeOrganizationId, user, organizations }`.

- Body: `{ name, email, password, organizationName? }`

### `POST /api/v1/auth/login`

Authenticates user credentials, sets `dlr_refresh_token` and `dlr_csrf_token` cookies, and returns session payload.

- Body: `{ email, password, organizationId? }`

### `POST /api/v1/auth/refresh`

Rotates the refresh token from the `dlr_refresh_token` `httpOnly` cookie. Requires matching `dlr_csrf_token` cookie and `X-CSRF-Token` header when cookie auth is present. Detects refresh token reuse and revokes compromised sessions immediately.

### `POST /api/v1/auth/logout`

Revokes the active session (via Bearer access token and/or `dlr_refresh_token` cookie) and clears auth cookies.

### `GET /api/v1/auth/me`

Protected (`Authorization: Bearer <accessToken>`). Returns `{ user, activeOrganizationId, organizations }`.

### `POST /api/v1/auth/switch-organization`

Protected. Verifies active membership in `{ organizationId }`, updates session active organization, records an audit log, and returns a refreshed `accessToken` + profile bundle.

---

## Organizations & Membership Management

All `/organizations` routes require `Authorization: Bearer <accessToken>`.

### `POST /api/v1/organizations`

Creates a new organization and assigns the creator `ADMIN` membership.

- Body: `{ name, slug?, description? }`

### `GET /api/v1/organizations`

Lists all active organizations where the authenticated user holds an `ACTIVE` membership.

### `POST /api/v1/organizations/invitations/accept`

Accepts a pending organization invitation token for the authenticated user (requires authenticated user's email to match the invitation email).

- Body: `{ token }`

### `GET /api/v1/organizations/:id`

Permission: `org:read` (all org members).

### `PATCH /api/v1/organizations/:id`

Permission: `org:update` (`ADMIN`).

- Body: `{ name?, description? }`

### `GET /api/v1/organizations/:id/members`

Permission: `org:members:read` (`ADMIN`, `ANALYST`).

### `PATCH /api/v1/organizations/:id/members/:memberId`

Permission: `org:members:manage` (`ADMIN`). Updates a member's role; prevents demoting the last active `ADMIN`.

- Body: `{ role }`

### `DELETE /api/v1/organizations/:id/members/:memberId`

Permission: `org:members:manage` (`ADMIN`). Removes a member; prevents removing the last active `ADMIN`.

### `POST /api/v1/organizations/:id/invitations`

Permission: `org:invitations:manage` (`ADMIN`). Issues an invitation (hashed with HMAC-SHA256 in DB; raw token returned once to creator).

- Body: `{ email, role }`

### `GET /api/v1/organizations/:id/invitations`

Permission: `org:invitations:read` (`ADMIN`). Lists organization invitations without exposing token hashes.

### `DELETE /api/v1/organizations/:id/invitations/:invitationId`

Permission: `org:invitations:manage` (`ADMIN`). Revokes a pending invitation.

---

## Data Sources (Phase 3)

All `/sources` routes require `Authorization: Bearer <accessToken>` and organization context (`X-Organization-Id` or session active organization).

### `GET /api/v1/sources`

Permission: `sources:read`. Paginated list with optional `type`, `status`, and `search` filters.

### `POST /api/v1/sources/upload`

Permission: `sources:write`. Multipart `file` upload (`PDF`, `DOCX`, `XLSX`, `CSV`, `TXT`, `JSON`, max `MAX_UPLOAD_SIZE_MB`). Validates extension, MIME type, magic bytes, UTF-8/JSON structure, path traversal, and ZIP archive-bomb thresholds before persisting metadata and SHA-256 checksum.

### `GET /api/v1/sources/:id`

Permission: `sources:read`. Returns organization-scoped source metadata (never exposes server filesystem paths or OAuth tokens).

### `GET /api/v1/sources/:id/scans`

Permission: `sources:read`. Returns recent scan history (`ScanJob` entries) associated with the source.

### `DELETE /api/v1/sources/:id`

Permission: `sources:delete`. Deletes the source record and unlinks the temporary stored document (blocked with `409 CONFLICT` while referenced by an active `QUEUED`/`RUNNING` scan).

---

## GitHub Integration (Phase 6)

### `GET /api/v1/sources/github/status`

Permission: `sources:read`. Reports honest server OAuth/webhook configuration status (`configured`, `webhookConfigured`) and active organization GitHub connection summary (`githubLogin`, `scopes`, `connectedRepositoriesCount`), never exposing encrypted or plaintext tokens.

### `POST /api/v1/sources/github/connect`

Permission: `sources:write`. Issues a single-use HMAC-hashed CSRF `state` bound to `{ organizationId, userId }` and returns GitHub OAuth `authorizationUrl` (`503 GITHUB_NOT_CONFIGURED` if `GITHUB_CLIENT_ID`/`GITHUB_CLIENT_SECRET` are unset).

### `GET /api/v1/sources/github/callback`

OAuth callback endpoint (authenticated via single-use database `state` record rather than Bearer JWT). Exchanges the authorization code for a GitHub token, encrypts the token with AES-256-GCM (`ENCRYPTION_MASTER_KEY`), stores `GitHubConnection`, records `GITHUB_CONNECTED`, and redirects to `APP_WEB_URL` (or returns JSON when requested).

### `GET /api/v1/sources/github/repositories`

Permission: `sources:read`. Decrypts the organization's OAuth token in memory and lists authorized repositories via the GitHub REST API.

### `POST /api/v1/sources/github/repositories`

Permission: `sources:write`. Verifies repository authorization against the GitHub REST API and registers selected repositories as `GITHUB` `DataSource` records.

### `DELETE /api/v1/sources/github/disconnect`

Permission: `sources:delete`. Purges the `GitHubConnection` record (destroying encrypted credentials), marks attached `GITHUB` sources `DISCONNECTED`, and logs `GITHUB_DISCONNECTED`.

### `POST /api/v1/sources/github/webhook`

GitHub webhook receiver authenticated with `X-Hub-Signature-256` HMAC-SHA256 verification (`crypto.timingSafeEqual`) over raw JSON payload bytes (`GITHUB_WEBHOOK_SECRET`). Triggers asynchronous scans for matching connected repositories on `push` events targeting the configured default branch.

---

## Scan Center (Phase 3)

All `/scans` routes require `Authorization: Bearer <accessToken>` and organization context.

### `POST /api/v1/scans`

Permission: `scans:start`. Validates `sourceIds` belong strictly to the active organization, creates a `ScanJob` (`QUEUED`), enqueues a BullMQ job, and emits `scan:queued` to authorized Socket.IO rooms.

### `GET /api/v1/scans`

Permission: `scans:read`. Paginated scan list with optional `status` and `sourceId` filters.

### `GET /api/v1/scans/:id`

Permission: `scans:read`. Returns full scan job details and per-source parse statistics.

### `GET /api/v1/scans/:id/progress`

Permission: `scans:read`. Lightweight progress snapshot (`status`, `progress`, `currentStage`, `stats`).

### `POST /api/v1/scans/:id/cancel`

Permission: `scans:cancel`. Cancels `QUEUED` jobs immediately or signals `cancelRequested` on `RUNNING` jobs.

### `POST /api/v1/scans/:id/retry`

Permission: `scans:start`. Enqueues a fresh `ScanJob` for `FAILED` or `CANCELLED` scans.

### `GET /api/v1/scans/:id/findings`

Permission: `findings:read` or `findings:read_assigned`. Returns paginated persisted findings detected in the scan (automatically filtered to `assignedToUserId` for `DEVELOPER`).

---

## Findings Explorer (Phase 4)

All `/findings` routes require `Authorization: Bearer <accessToken>` and organization context.

### `GET /api/v1/findings`

Permission: `findings:read` (or `findings:read_assigned` scoped to assigned findings for `DEVELOPER`). Supports `category`, `severity`, `status`, `exposureClassification`, `sourceId`, `scanId`, `search`, `sortBy`, `sortOrder`, `page`, and `limit`.

### `GET /api/v1/findings/summary`

Permission: `findings:read` (or `findings:read_assigned`). Returns aggregated finding counts by severity, category, status, and exposure classification.

### `GET /api/v1/findings/:id`

Permission: `findings:read` (or assigned `DEVELOPER`). Returns redacted evidence, risk breakdown, remediation guidance, scan history, and activity timeline.

### `PATCH /api/v1/findings/:id/status`

Permission: `findings:remediate` / `findings:triage` / `findings:assign`. Updates remediation status, exposure classification, assignee, and activity log (`DEVELOPER` restricted to `IN_PROGRESS`/`RESOLVED` on assigned findings).

### `POST /api/v1/findings/:id/false-positive`

Permission: `findings:triage` (`ADMIN`, `ANALYST`). Marks a finding `FALSE_POSITIVE` with audit-logged justification.

---

## Incident Center (Phase 5)

All `/incidents` routes require `Authorization: Bearer <accessToken>` and organization context.

### `POST /api/v1/incidents`

Permission: `incidents:create` (`ADMIN`, `ANALYST`). Creates an incident, validates & assigns optional `ADMIN`/`ANALYST` owner, links findings (promoting them to `CONFIRMED_INCIDENT`), and appends timeline & audit records.

### `GET /api/v1/incidents`

Permission: `incidents:read`. Paginated list supporting `status`, `severity`, `assignedToUserId`, and `search`.

### `GET /api/v1/incidents/:id`

Permission: `incidents:read`. Returns incident details, populated linked findings, notes, and timeline.

### `PATCH /api/v1/incidents/:id`

Permission: `incidents:manage` (`ADMIN`, `ANALYST`). Updates incident metadata, status transitions (reopening `CLOSED` incidents restricted to `ADMIN`), analyst assignment, remediation summary, and linked findings.

### `POST /api/v1/incidents/:id/notes`

Permission: `incidents:manage` (`ADMIN`, `ANALYST`). Appends an `INVESTIGATION` or `REMEDIATION` note, timeline entry, and audit event.

---

## Analytics, Notifications & Audit Logs (Phase 7)

All routes require `Authorization: Bearer <accessToken>` and organization context.

### `GET /api/v1/analytics/overview`

Permission: `analytics:read` (`ADMIN`, `ANALYST`, `VIEWER`). Computes live MongoDB aggregations across `ScanJob`, `Finding`, `Incident`, and `AuditLog` (`scans`, `findings`, `incidents`, `averageRemediationHours`, `topSources`, and `recentEvents`).

### `GET /api/v1/analytics/trends?days=14`

Permission: `analytics:read`. Returns contiguous daily UTC buckets (`7`–`90` days) for `findingsDetected`, `findingsResolved`, `avgRiskScore`, `scansCompleted`, and `incidentsOpened`.

### `GET /api/v1/analytics/categories` & `GET /api/v1/analytics/severity`

Permission: `analytics:read`. Returns active non-false-positive finding distributions grouped by category, severity, and exposure classification.

### `GET /api/v1/notifications`, `PATCH /api/v1/notifications/read-all`, `PATCH /api/v1/notifications/:id/read`

Permission: `notifications:read`. Lists organization-scoped and user-targeted notifications with per-user `isRead` & `unreadCount`, plus single and bulk read-acknowledgement endpoints. Notifications are also streamed in real time over Socket.IO (`notification:created`).

### `GET /api/v1/audit-logs`

Permission: `audit:read` (`ADMIN`, `ANALYST` only). Paginated organization audit trail supporting `action`, `outcome`, `targetType`, and `search` filters with automated sensitive-key metadata redaction.
