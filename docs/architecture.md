# DataLeak Radar — System Architecture (JavaScript Edition)

## 1. Product Overview

**DataLeak Radar** is an enterprise sensitive-data exposure detection and monitoring SaaS platform built with the MERN stack (`MongoDB Atlas`, `Express`, `React`, `Node.js`) in pure **JavaScript ES6+**, paired with `Redis`, `BullMQ`, `Socket.IO`, `Tailwind CSS`, `Recharts`, and `Zod`.

### Core Product Principle

Detection of sensitive information does **not** automatically indicate a data breach. DataLeak Radar enforces strict separation across four classification states:

1. **Detected** (`DETECTED`) — pattern, checksum, or contextual indicator matched.
2. **Potentially Exposed** (`POTENTIALLY_EXPOSED`) — exposure surface identified across artifacts without external verification.
3. **Verified Exposure** (`VERIFIED_EXPOSURE`) — exposure independently validated by an analyst.
4. **Confirmed Incident** (`CONFIRMED_INCIDENT`) — escalated and managed inside Incident Center.

---

## 2. Monorepo Topology

```text
dataleak-radar/
  apps/
    api/        # Express + Socket.IO REST API, auth, RBAC, tenant isolation, analytics, notifications
    web/        # React + Vite + Tailwind CSS + Recharts + JSX console
    worker/     # Separate BullMQ scan worker, bounded document/GitHub ingestion, detection & risk engine
  packages/
    shared/     # Shared RBAC matrix, security constants, Zod validation schemas, utilities
  samples/
    demo-org/   # Synthetic test documents & sample microservice repository
  docs/         # Architecture, API specification, security model, and design system
```

---

## 3. End-to-End Runtime Architecture

```text
+-----------------------+          HTTPS / JSON + Cookies         +----------------------------------+
|   React + Vite Web    | <-------------------------------------> |      Express API (@dataleak/api) |
|   (@dataleak/web)     |   Authorization: Bearer <accessToken>   |                                  |
+-----------------------+   dlr_refresh_token (httpOnly)          | - Helmet + CORS + Request ID     |
            ^               dlr_csrf_token + X-CSRF-Token         | - Input Sanitizer + Zod Validate |
            |                                                     | - Rate Limiter + Auth + RBAC     |
            | Socket.IO (org:<id>, orguser:<org>:<user>, scan:<id>) - GitHub OAuth + Webhook HMAC    |
            +---------------------------------------------------->| - Analytics Aggregations         |
                                                                  +--------+----------------+--------+
                                                                           |                |
                                                              Mongoose     |                | BullMQ + Redis Pub/Sub
                                                                           v                v
+-----------------------+       Mongoose Persistence              +----------------+  +-------------+
| BullMQ Scan Worker    | <-------------------------------------> | MongoDB Atlas  |  |    Redis    |
| (@dataleak/worker)    |   Redacted Findings, ScanJobs, Notifs   | (Tenant-Scoped |  | (Scan Queue |
| - Document Parsers    |                                         |  Compound Idx) |  |  & Events)  |
| - GitHub REST Fetcher | <---------------------------------------------------------------> |
| - Detection & Risk    |                 Subscribe/Publish SCAN_EVENTS_CHANNEL
+-----------------------+
```

### Key Architectural Decisions

1. **Pure JavaScript ES6+ Across All Workspaces**:
   Every package runs standard ESM (`"type": "module"`), JSX for React UI, JSDoc where helpful, and Zod schemas for validation at system boundaries.
2. **Defense-in-Depth Secret Hygiene**:
   - Raw secrets matched during scanning are scrubbed across entire lines before finding persistence (`[REDACTED:CATEGORY]`).
   - Correlation across scans uses keyed HMAC-SHA256 fingerprints (`HMAC_KEY` kept outside MongoDB).
   - GitHub OAuth tokens are encrypted at rest with AES-256-GCM (`ENCRYPTION_MASTER_KEY`, `select: false`) and decrypted in memory only when listing repositories or scanning trees.
3. **Isolated Execution**:
   Document parsers and GitHub tree scanners never execute uploaded file contents or cloned repository code; all GitHub scanning operates strictly over bounded GitHub REST tree and blob APIs.
4. **Organization-Based Multi-Tenancy**:
   Every tenant-owned collection carries `organizationId`, indexed for tenant queries and enforced on every HTTP route (`requireOrganization`, `requirePermissions`) and Socket.IO room subscription.
