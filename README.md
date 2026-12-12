# DataLeak Radar

Unified Sensitive Data Exposure Detection and Monitoring Platform built with the MERN stack using **JavaScript ES6+** throughout (`React`, `Vite`, `Tailwind CSS`, `Express`, `MongoDB Atlas`, `Redis`, `BullMQ`, `Socket.IO`, `Zod`).

> **Product Principle:** Detection of sensitive information does not automatically indicate a data breach. DataLeak Radar maintains strict distinctions between **Detected** sensitive information, **Potentially Exposed** artifacts, **Verified Exposure**, and **Confirmed Incidents**.

## Implemented Architecture & Phases (1–8 Complete)

- **Phase 1 — Foundation & Migration**: Pure JavaScript ES6+ and JSX pnpm monorepo (`@dataleak/shared`, `@dataleak/api`, `@dataleak/web`, `@dataleak/worker`), Express `/api/v1`, Helmet/CORS/rate limiting/NoSQL sanitization, rotating refresh sessions with reuse detection & CSRF, `bcryptjs` password hashing, multi-tenant organizations, invitations, RBAC (`ADMIN`, `ANALYST`, `DEVELOPER`, `VIEWER`), and append-only audit logs.
- **Phase 2 — Enterprise Console UI**: Dark cybersecurity design system ([docs/design-system.md](docs/design-system.md)), collapsible sidebar, organization switcher, module search, notification center, profile menu, and full Auth/Team/Settings flows.
- **Phase 3 — Document Ingestion & Scanning**: Multipart uploads (`PDF`, `DOCX`, `XLSX`, `CSV`, `TXT`, `JSON`) with magic-byte, MIME, path-traversal, and ZIP archive-bomb protection; BullMQ + Redis worker with bounded parsers and real-time Socket.IO scan progress.
- **Phase 4 — Detection & Risk Engine**: Modular detector registry covering Credentials, PII, Financial (Luhn + IBAN mod-97), and Confidential indicators; Shannon entropy checks, false-positive suppression, secret redaction, keyed HMAC-SHA256 correlation fingerprints (`HMAC_KEY`), deduplication, and explainable 0–100 risk scoring.
- **Phase 5 — Incident Management**: `Incident` model linking findings (`CONFIRMED_INCIDENT`), analyst assignment, status lifecycle (`OPEN`, `INVESTIGATING`, `REMEDIATION`, `RESOLVED`, `CLOSED` with `ADMIN`-only reopen), investigation/remediation notes, timelines, and audit records.
- **Phase 6 — GitHub Integration**: Least-privilege GitHub OAuth flow (`/sources/github/connect`, single-use HMAC state `/sources/github/callback`) with AES-256-GCM encrypted credentials (`ENCRYPTION_MASTER_KEY`), repository verification & selection, disconnect, scan history, HMAC-SHA256 `X-Hub-Signature-256` webhook verification, and non-executing repository REST tree scanning with file-path and line-number attribution.
- **Phase 7 — Analytics, Notifications & Audit Explorer**: Real MongoDB aggregation APIs (`/api/v1/analytics/*`), interactive Recharts dashboards, persistent per-user/org notifications streamed over Socket.IO (`notification:created`), and role-restricted Audit Log explorer (`/audit-logs`).
- **Phase 8 — Verification, Benchmarks & Demo Readiness**: Labeled synthetic dataset precision/recall benchmark, security/upload/NoSQL/cross-tenant isolation suite, synthetic demo workspace seed script, sample documents/repo under [`samples/demo-org`](samples/demo-org), and production build checks.

---

## Prerequisites

- **Node.js**: `>= 20.0.0` (verified on `v22.17.0`)
- **pnpm**: `>= 9.0.0` (verified on `10.23.0`)
- **MongoDB Atlas** cluster (or local Docker MongoDB via `docker-compose.yml`)
- **Redis** instance (Redis 7+ or managed TLS `rediss://`)

---

## Environment, MongoDB Atlas & Redis Configuration (PowerShell)

1. Install dependencies:
   ```powershell
   pnpm install
   ```
2. Create your root `.env` from template:
   ```powershell
   Copy-Item .env.example .env
   ```
3. **MongoDB Atlas Configuration**:
   - Create a MongoDB Atlas database user and allow your application IP(s) in **Network Access**.
   - Set `MONGODB_URI` in `.env`:
     ```env
     MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/dataleak_radar?retryWrites=true&w=majority
     ```
4. **Redis Configuration**:
   - For local Docker (`docker-compose.yml`), use `REDIS_URL=redis://127.0.0.1:6379`.
   - For managed/TLS Redis, use `REDIS_URL=rediss://:<password>@<host>:<port>`.
5. **Cryptographic Keys & Optional GitHub OAuth**:
   - Replace `JWT_ACCESS_SECRET`, `REFRESH_TOKEN_HMAC_SECRET`, `COOKIE_SECRET`, `HMAC_KEY`, and `ENCRYPTION_MASTER_KEY` (64 hex chars for AES-256-GCM) with strong random secrets outside MongoDB.
   - To enable live GitHub OAuth & push webhooks, register a GitHub OAuth App pointing to `http://localhost:4000/api/v1/sources/github/callback` and set `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, and `GITHUB_WEBHOOK_SECRET` in `.env` (when blank, DataLeak Radar honestly reports GitHub as `Not Configured`).

---

## Startup, Demo Seeding & Build Commands (PowerShell)

```powershell
# Optional: Start local MongoDB 7 + Redis 7 containers
docker compose up -d

# Optional: Seed fictional demo organization ("Meridian FinTech Demo")
pnpm seed:demo

# Terminal 1: Start Express API + Socket.IO server (http://localhost:4000)
pnpm dev:api

# Terminal 2: Start Vite React Console (http://localhost:5173)
pnpm dev:web

# Terminal 3: Start BullMQ Scan & Detection Worker
pnpm dev:worker
```

### Synthetic Demo Accounts (`pnpm seed:demo`)

All seeded credentials and files in [`samples/demo-org`](samples/demo-org) are synthetic demonstration artifacts:

- **Administrator**: `admin@meridian-demo.example` / `DemoAdmin#2026!`
- **Analyst**: `analyst@meridian-demo.example` / `DemoAnalyst#2026!`
- **Developer**: `developer@meridian-demo.example` / `DemoDeveloper#2026!`

### Testing, Linting & Production Commands

```powershell
# Format & Lint
pnpm format:check
pnpm lint

# Run all unit, integration, worker, benchmark, security & UI tests
pnpm test

# Per-package test commands
pnpm test:shared
pnpm test:worker
pnpm test:api
pnpm test:web

# Production frontend build (outputs apps/web/dist)
pnpm build

# Production backend API & worker start
pnpm --filter @dataleak/api start
pnpm --filter @dataleak/worker start
```

---

## Documentation

- [System Architecture](docs/architecture.md)
- [API Specification](docs/api-specification.md)
- [Security Model](docs/security-model.md)
- [Design System](docs/design-system.md)
