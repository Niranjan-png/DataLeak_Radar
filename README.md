# DataLeak Radar

Unified Sensitive Data Exposure Detection and Monitoring Platform built with the MERN stack using **JavaScript ES6+** throughout (`React`, `Vite`, `Tailwind CSS`, `Express`, `MongoDB Atlas`, `Redis`, `BullMQ`, `Socket.IO`, `Zod`).

> **Product Principle:** Detection of sensitive information does not automatically indicate a data breach. DataLeak Radar distinguishes between detected sensitive data, potentially exposed artifacts, independently verified exposures, and confirmed security incidents.

## Current Implementation Status

- **Phase 1 — Foundation and Migration (Implemented & Verified):**
  - Migrated existing workspace from TypeScript to pure JavaScript ES6+ and JSX
  - Configured pnpm monorepo (`@dataleak/shared`, `@dataleak/api`, `@dataleak/web`)
  - Configured Vite, React, Tailwind CSS, React Router, and TanStack Query in `@dataleak/web`
  - Configured Express API (`/api/v1`) with Helmet, CORS, rate limiting, request sanitization, Zod validation, `bcryptjs` password hashing, rotating refresh sessions with reuse detection, CSRF protection, multi-tenant organization isolation, RBAC (`ADMIN`, `ANALYST`, `DEVELOPER`, `VIEWER`), invitation workflow, and audit logging
  - Configured MongoDB Atlas / Mongoose and Redis client connectivity
- **Upcoming Phases:**
  - Phase 2: Complete dark enterprise design system, application shell, auth UI, and module screens
  - Phase 3: Document ingestion, parsers, BullMQ worker (`apps/worker`), Socket.IO scan progress
  - Phase 4: Detection & explainable risk scoring engine
  - Phase 5: Incident Center & remediation tracking
  - Phase 6: GitHub integration & repository scanning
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

# 6. Run linting and automated tests
pnpm lint
pnpm test

# 7. Production build for web frontend
pnpm build
```

## Documentation

- [System Architecture](docs/architecture.md)
- [API Specification](docs/api-specification.md)
- [Security Model](docs/security-model.md)
