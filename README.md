# DataLeak Radar

Unified Sensitive Data Exposure Detection and Monitoring Platform built with the MERN stack using **JavaScript ES6+** throughout (`React`, `Vite`, `Tailwind CSS`, `Express`, `MongoDB Atlas`, `Redis`, `BullMQ`, `Socket.IO`, `Zod`).

> **Product Principle:** Detection of sensitive information does not automatically indicate a data breach. DataLeak Radar distinguishes between detected sensitive data, potentially exposed artifacts, independently verified exposures, and confirmed security incidents.

## Current Implementation Status

- **Phase 1 — Foundation and Migration (Implemented & Verified):**
  - Pure JavaScript ES6+ and JSX pnpm monorepo (`@dataleak/shared`, `@dataleak/api`, `@dataleak/web`)
  - Express API (`/api/v1`) with Helmet, CORS, rate limiting, request sanitization, Zod validation, `bcryptjs` password hashing, rotating refresh sessions with reuse detection, CSRF protection, multi-tenant organization isolation, RBAC (`ADMIN`, `ANALYST`, `DEVELOPER`, `VIEWER`), invitation workflow, and audit logging
  - MongoDB Atlas / Mongoose and Redis client connectivity
- **Phase 2 — Professional Frontend (Implemented & Verified):**
  - Enterprise dark cybersecurity design system ([docs/design-system.md](docs/design-system.md)) with reusable UI primitives
  - Responsive application shell with collapsible sidebar, top navigation bar, live organization switcher, module search, notification center, and profile menu
  - React Hook Form + Zod authentication (`/login`, `/register`) with in-memory JWT + cookie session restoration
  - Live API-connected Team Management (`/team`) and Settings (`/settings`) plus Overview (`/overview`) and honest phase-ready screens for Data Sources, Scan Center, Findings, Incident Center, Analytics, and Audit Logs
- **Phase 3 — Document Ingestion and Scanning (Implemented & Verified):**
  - Secure multipart document uploads (`PDF`, `DOCX`, `XLSX`, `CSV`, `TXT`, `JSON`) with magic-byte, MIME, path-traversal, and ZIP/archive-bomb protection
  - Separate BullMQ worker (`@dataleak/worker`) with bounded parsers for all 6 document formats
  - Asynchronous scan lifecycle (`QUEUED`, `RUNNING`, `COMPLETED`, `FAILED`, `CANCELLED`) with cancel, retry, and tenant-authenticated Socket.IO real-time progress updates
  - Live Data Sources and Scan Center frontend pages connected to `/api/v1/sources`, `/api/v1/scans`, and Socket.IO
- **Phase 4 — Detection and Risk Engine (Implemented & Verified):**
  - Modular detector registry (`@dataleak/worker`) covering Credentials, PII, Financial (Luhn & IBAN mod-97 validated), and Confidential indicators
  - Shannon entropy analysis, contextual keyword checks, false-positive suppression, secret redaction, and keyed HMAC-SHA256 correlation fingerprinting (`HMAC_KEY`)
  - Explainable 0–100 risk scoring separating `severity`, `confidence`, and `riskScore` with conservative exposure classifications
  - Deduplicated `Finding` persistence, `/api/v1/findings` APIs with `DEVELOPER` assignment isolation, and live Findings Explorer & Finding Detail UI
- **Phase 5 — Incident Management (Implemented & Verified):**
  - `Incident` model with finding association (`CONFIRMED_INCIDENT` escalation), analyst assignment, status lifecycle (`OPEN`, `INVESTIGATING`, `REMEDIATION`, `RESOLVED`, `CLOSED`), ADMIN-restricted reopening of closed incidents, investigation/remediation notes, timelines, and audit events
  - Live Incident Center (`/incidents`) and Incident Detail (`/incidents/:id`) UI integrated with Findings and Overview metrics
- **Phase 6 — GitHub Integration (Implemented & Verified):**
  - GitHub OAuth flow (`/sources/github/connect`, single-use HMAC state `/sources/github/callback`) with AES-256-GCM encrypted token storage (`ENCRYPTION_MASTER_KEY`, `select: false`) and honest unconfigured fallback when OAuth environment variables are absent
  - Authorized repository listing, selection, disconnect, per-source scan history (`GET /sources/:id/scans`), and HMAC-SHA256 `X-Hub-Signature-256` webhook verification triggering `push` scans
  - Bounded GitHub REST tree/blob repository scanning in `@dataleak/worker` (skips binaries/`node_modules`, never executes code) with exact repository `filePath` + `lineNumber` findings
- **Upcoming Phases:**
  - Phase 7: Analytics & real-time notifications
  - Phase 8: Full end-to-end testing, security hardening, and production builds

## Prerequisites

- Node.js `>= 20.0.0` (verified on `v22.17.0`)
- pnpm `>= 9.0.0` (verified on `10.23.0`)
- MongoDB Atlas URI (or local Docker via `docker-compose.yml`)
- Redis instance (or local Docker via `docker-compose.yml`)

## PowerShell Setup & Startup Commands

```powershell
# 1. Install dependencies across all workspace packages
pnpm install

# 2. Create local environment file from template
Copy-Item .env.example .env
# Edit .env with your MongoDB Atlas MONGODB_URI, REDIS_URL, and strong random secrets

# 3. (Optional) Start local MongoDB & Redis via Docker
docker compose up -d

# 4. Start Backend API (Express on http://localhost:4000)
pnpm dev:api

# 5. Start Frontend Web Console (Vite on http://localhost:5173) in a second terminal
pnpm dev:web

# 6. Start Background Scan Worker in a third terminal (requires MongoDB + Redis)
pnpm dev:worker

# 7. Run linting and automated tests across all packages
pnpm lint
pnpm test

# 8. Production build for web frontend
pnpm build
```

## Documentation

- [System Architecture](docs/architecture.md)
- [API Specification](docs/api-specification.md)
- [Security Model](docs/security-model.md)
