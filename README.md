# Raasta — Government Service AI Navigator

A MERN SaaS application for turning Pakistani government-service questions into interviews, checklists, preparation timelines and cited official routes. Built from the supplied Government Service AI Assistant project document, with React, Express, MongoDB and Node.js.

**Delivery status:** source implementation and production bundle build are complete. 84 automated rule/security tests pass; one database integration test is skipped in the default run. This package is not a deployed or fully accepted live service. This execution environment prevented starting MongoDB and opening localhost in the browser. Live database, browser, OCR, AI-provider and vector-search acceptance remain to be run on your machine or deployment host. See [VALIDATION.md](docs/VALIDATION.md).

## What is included

- Citizen registration/sign-in, guest sessions, private saved plans, profile/password changes, account export and deletion.
- CNIC, Passport and Domicile workflows; new/renewal/lost/damaged/modification branches where applicable.
- English, Urdu and Roman Urdu citizen navigation; Urdu RTL layout.
- Adaptive interview, conditional requirements, checklist, timeline, print view and readiness calculation.
- Official-source register, review dates, evidence retrieval, immutable procedure versions and saved-plan refresh.
- Alibaba DashScope-compatible intent extraction and evidence selection, with optional MongoDB Atlas vector search.
- Synthetic PNG/JPEG OCR, text-based PDF/TXT extraction, masked field extraction and suggestion-only document matching.
- Small knowledge-admin area for sources, versioned procedures and review audit.
- Docker packaging, idempotent seeds, indexing worker and automated test suites.

The SaaS model is one hosted application serving independently owned citizen accounts. Global reviewed government knowledge is shared; each user's plans are private. Organization workspaces, payments and subscription tiers are not part of the supplied scope.

## Content that still needs verification

The CNIC and Karachi South domicile seeds are explicitly **illustrative**, because complete official evidence could not be verified during this build. They exercise the workflow but cannot produce a verified “Ready” result. Replace their example requirements with reviewed official content before public use. Do not simply remove the `educational` flag.

Passport seeds cover supported adult, in-person preparation using a curated DGI&P source summary. Minors, overseas cases and unresolved conditions are referred for review. Numeric fees and turnaround promises are withheld where evidence is missing or conflicting. “Ready” means the supported preparation checklist is complete; it is not government approval or proof of eligibility. Office entries are limited directory references with explicit instructions to confirm current address/hours.

Source reviews expire after 90 days by default. Running the seed again does not renew review dates or overwrite reviewed content. Full requirements and remaining acceptance gates are mapped in [REQUIREMENTS.md](docs/REQUIREMENTS.md).

## Run on your computer

Requirements: Node.js 24, npm, MongoDB 8 (local service or an Atlas connection), and a modern browser. AI and vector search additionally need your provider credentials and an Atlas deployment supporting Vector Search.

1. Extract this package and open a terminal in `raasta`.
2. Install the exact locked dependencies:

   ```bash
   npm ci
   ```

3. Copy `.env.example` to `.env` (`cp .env.example .env` on macOS/Linux; `Copy-Item .env.example .env` in PowerShell).
4. Generate a session secret, then paste its output into `SESSION_SECRET` in `.env`:

   ```bash
   node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
   ```

5. Set `MONGODB_URI` to your local database or Atlas connection string. For Atlas, create a database user and permit your application's network address. Keep credentials in `.env` or the hosting secret manager.
6. Start MongoDB if using a local service, then run:

   ```bash
   npm run seed
   npm run dev
   ```

7. Open [http://localhost:5173](http://localhost:5173). The browser uses the Vite proxy to Express on port 4000. Keep `APP_ORIGIN=http://localhost:5173` for this mode.

The development command starts the API, frontend and indexing worker. AI defaults to disabled so the guided matcher and deterministic plans work without paid credentials. The UI identifies that mode; it does not simulate live AI. To stop, press Ctrl+C.

### Local Docker alternative

Install Docker with Compose. Copy `.env.example` to `.env` and replace `SESSION_SECRET`, then:

```bash
docker compose up --build
```

Open [http://localhost:4000](http://localhost:4000). Compose overrides the development origin and MongoDB connection, keeps the database internal, and persists it in `raasta-db`. `docker compose down` stops services and preserves data; deleting the volume deletes data. This Compose configuration is for local development and uses keyword retrieval. The standalone Dockerfile is also available for a Node/container production host.

### Downloadable MongoDB demo mode

`npm run demo` downloads and launches a real MongoDB process through `mongodb-memory-server`, seeds a persistent `.local/demo-db` and starts the app. Use it only for local demos where running that binary is permitted. It is not a database mock or a production database service. The current build environment could not launch that process, so this command remains unverified here.

## Enable Alibaba AI and vector retrieval

Set these values in `.env`, using a model and endpoint available to your Alibaba account:

```dotenv
AI_ENABLED=true
AI_API_KEY=your-provider-secret
AI_BASE_URL=https://dashscope-intl.aliyuncs.com/compatible-mode/v1
AI_MODEL=qwen-plus
EMBEDDING_MODEL=text-embedding-v3
VECTOR_ENABLED=false
VECTOR_INDEX=knowledge_vector
```

Restart the app. The provider must support the compatible `chat/completions` JSON-output and `embeddings` APIs. The supplied names are configurable defaults, not a claim that your account has access. Intent extraction produces validated structured fields. Evidence selection can return only IDs of retrieved passages; the app renders stored evidence and translated rules, not model-invented fees or deadlines.

To use semantic retrieval:

1. Connect to an Atlas deployment with Vector Search and index-management privileges.
2. Ensure substantive official sources are reviewed and current.
3. Run `npm run index:vector`. It embeds reviewed chunks and creates/updates the vector index using the returned embedding dimension.
4. Wait for the index to become ready in Atlas; index creation is asynchronous.
5. Set `VECTOR_ENABLED=true`, restart the web process, and run `npm run worker` as a separate long-running process (development already starts it).

New source approvals enqueue indexing jobs when vector mode is enabled. The worker retries three times and reports failed jobs in the `indexjobs` collection. Re-review the source to enqueue a retry after fixing configuration. Run one indexing worker for this initial deployment. If embeddings or retrieval fail, the app states that evidence is unavailable. With vector mode disabled it labels its lexical matcher as keyword retrieval.

See MongoDB's [Node driver index documentation](https://www.mongodb.com/docs/drivers/node/current/indexes/) for index management and asynchronous search-index behavior.

## Create a knowledge administrator

There are no default credentials. Choose a new email that has not already registered. Temporarily set `ADMIN_EMAIL`, `ADMIN_PASSWORD` (12–128 characters), and optionally `ADMIN_NAME` in your local `.env` or hosting secret environment, then:

```bash
npm run admin
```

Remove `ADMIN_PASSWORD` immediately afterwards. Sign in through the normal sign-in screen and open Administration. The bootstrap command refuses to overwrite or promote an existing account.

### Review and publish procedures

1. Create/edit an official source in Administration. The URL must belong to the approved government-host allowlist in `server/retrieval.js`.
2. Paste reviewed evidence, or run `npm run ingest -- source-key` to fetch the registered official HTML/PDF. A local plain-text file can be provided as a second argument if an authorized copy is available. Ingestion resets review; access failures must be reviewed manually, not bypassed.
3. Compare the full evidence against each eligibility condition, requirement, instruction, fee and timing note. Record a meaningful review note. Mark ambiguous evidence as conflict or draft.
4. Clone a procedure into a new version. Edit its translated JSON rules, source references and location scope. Every conditional field must reference an available question/option. Correct illustrative content completely before setting `educational=false`.
5. Publish after all references are reviewed and fresh. Validation checks structure and source status; the administrator is responsible for the factual accuracy of the mappings.

Existing plans keep their original procedure snapshot. Changed source content makes their readiness require verification. “Refresh procedure” creates a new plan with compatible answers and resets document confirmations, preserving the old plan.

## Synthetic document demonstration

Use `examples/synthetic-cnic.txt` or the panel's sample button. Confirm synthetic-document consent, select a document type, extract/correct text, then request matching. Images use browser OCR; PDFs must contain text (up to five pages). For scanned PDFs, export one page as PNG/JPEG. Files are limited to 5 MB; images to 20 megapixels.

OCR language models download from the Tesseract language-data CDN. Images stay in the browser. The user explicitly sends extracted text to the API for matching; that text and raw files are not persisted. Match metadata has a MongoDB TTL of 24 hours (deletion is asynchronous). Extracted names/dates/masked references are returned only for review. Matching never automatically completes the checklist or authenticates an identity.

## Verify and deploy

```bash
npm test
npm run build
npm run test:integration
npx playwright install chromium
npm run test:e2e
```

The integration suite requires permission to launch a real downloaded MongoDB binary. Browser tests use clearly labeled UI fixtures; they are not proof of production database or AI behavior. Keep port 5173 free and stop `npm run dev` before the fixture browser suite. See [VALIDATION.md](docs/VALIDATION.md) for the exact results and real-system acceptance steps.

For production use a long-running Node 24/container host with outbound MongoDB connectivity and HTTPS. The included image runs Express and the built React bundle on port 4000:

1. Configure secrets: `MONGODB_URI`, random `SESSION_SECRET`, `NODE_ENV=production`, `APP_ORIGIN=https://your-domain`, `PORT`, plus AI/vector settings as needed.
2. Build with `npm ci && npm run build`, or build the Dockerfile.
3. Run the idempotent seed as a one-off release command, then `npm start` for the web service and `npm run worker` for vector indexing.
4. Terminate TLS at the hosting reverse proxy. Set `TRUST_PROXY=1` only when exactly one trusted proxy fronts the app and direct access is blocked. Otherwise keep 0 or adjust the trust configuration to match the actual topology. Secure cookies require HTTPS.
5. Use `/api/health` for database health, configure automatic restart and MongoDB backups, and verify restore. Health reports AI configuration, not an actual provider probe.
6. Complete content review and the live acceptance checklist before inviting public users.

The application uses Mongo-backed sessions, Argon2 passwords, CSRF checks and Helmet headers. Rate limits currently live per Node process; multiple web replicas need a shared rate-limit store or gateway limit. Follow the [Express production security guidance](https://expressjs.com/en/advanced/best-practice-security/) when configuring the hosting boundary. There is no uptime or performance guarantee based on this build.

Cloudflare Workers-only hosting cannot run this conventional Express/MongoDB process unchanged. A suitable Node/container host is required to retain the requested MERN stack.

## Project map

| Path | Purpose |
|---|---|
| `client/` | React screens, translations, document processing and responsive styles |
| `server/app.js` | Authenticated APIs, ownership, source review and procedure publishing |
| `server/engine.js` | Deterministic interview/readiness decisions |
| `server/data/catalog.js` | Three-service catalog and translated seed procedures |
| `server/models.js` | MongoDB schemas and indexes |
| `server/ai.js`, `server/retrieval.js` | Provider adapter and official-evidence retrieval |
| `server/worker.js` | Queued embedding updates |
| `scripts/` | Seed, admin bootstrap, ingestion, vector setup and bounded local load check |
| `tests/` | Rule/security tests, real-Mongo integration, separate browser fixtures |
| `docs/` | Requirements traceability, API contract and validation handoff |

Generated `node_modules`, `dist`, OCR runtime assets and local databases are excluded from the archive; install/build commands recreate the dependencies and assets. No real user data or API secrets are included.
