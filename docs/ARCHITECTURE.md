# Architecture

The browser and Express API form one web origin. MongoDB persists user-owned plans and shared versioned government knowledge. Deterministic rules remain responsible for readiness; model calls handle language/intent and evidence selection.

```mermaid
flowchart TD
  UI[React citizen interface] --> API[Express API]
  API --> RULES[Interview and readiness rules]
  API --> DB[(MongoDB)]
  API --> RET[Reviewed evidence retrieval]
  RET --> DB
  RET --> AI[Alibaba compatible APIs]
  ADMIN[Knowledge review] --> API
  WORKER[Indexing worker] --> DB
  WORKER --> AI
```

The source register records provenance, content hash and review freshness. A procedure version embeds translated questions, conditions, requirements and steps. Creating a plan copies its version into an immutable snapshot and records source hashes. Saving answers/checks uses a separate revision number to reject stale changes. Source edits or expiry invalidate verified readiness without rewriting the user's saved plan.

Ingestion accepts only registered approved official URLs, cleans HTML/PDF text, and resets review. Human review is the publication boundary. Chunks retain source metadata and content hashes; retrieval excludes unreviewed, expired and outdated content. Vector mode uses Atlas and provider embeddings. Keyword mode is a separately labeled development fallback. AI selects only retrieved IDs, preventing generated procedural prose from becoming the source of critical facts.

The browser processes synthetic file bytes locally and sends only consented extracted text for matching. The server returns transient fields and stores limited match metadata with expiry. This is document preparation assistance, not identity/authenticity verification.

SaaS isolation is at citizen-account level: every private plan query includes a session-derived owner. Public service knowledge is shared. Administrator rights are loaded from MongoDB rather than trusted from request input. Mongo-backed cookie sessions, CSRF/origin enforcement and per-process limits protect the initial deployment boundary. Organization tenancy and billing are not introduced.

Production consists of the Node web service, MongoDB/Atlas and, when semantic retrieval is enabled, one indexing worker. A hosting proxy supplies HTTPS. The worker is separate so source embedding does not block interactive page requests. There is no runtime mock database in the production server.
