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
