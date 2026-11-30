# API contract

Base path `/api`. The built frontend and API use one origin; Vite proxies the API in development. JSON request bodies are limited to 100 KB. Unknown fields are rejected on mutation schemas. Responses use JSON; errors have `{ "error": "message" }` (validation may include details).

Start with `GET /auth/session`; retain its session cookie and `csrfToken`. Send `X-CSRF-Token: <token>` on POST/PUT/PATCH/DELETE. Sign-in, registration and password changes return a fresh token. Browser mutations must originate from `APP_ORIGIN`. `401` means sign-in required, `403` means authorization/CSRF/origin failure, `404` hides nonexistent or unowned plans, `409` means conflict, `422` means invalid input, `429` means rate limit and `503` means database unavailable.

## Citizen routes

| Method and route | Input | Output/purpose |
|---|---|---|
| GET `/health` | None | Actual MongoDB connection state; AI configured/not-probed flag; retrieval mode |
| GET `/auth/session` | Cookie if present | Public user, CSRF token, capabilities; creates guest session |
| POST `/auth/register` | `name`, `email`, `password` (12–128) | Creates citizen, transfers guest plans, rotates session |
| POST `/auth/login` | `email`, `password` | Signs in, transfers guest plans, rotates session |
| POST `/auth/logout` | Empty body | Destroys current session |
| PATCH `/auth/profile` | `name` | Updated public user; signed-in users only |
| POST `/auth/password` | `currentPassword`, `newPassword` | Replaces password and invalidates existing sessions |
| GET `/services` | Optional search query `q` | Catalog, scenario labels and source state |
| GET `/sources` | None | Source register and freshness |
| GET `/offices` | `serviceId`, optional `city` | Limited source-linked office directory |
| POST `/navigate` | `text` | Service/scenario/language/location, matching method and candidates |
| POST `/plans` | `serviceId`, `scenario`, optional `language`, `goal`, `location` | New owned plan from latest published procedure |
| GET `/plans` | Optional `page`, default 1 | 20 owned plans/page, total and page |
| GET `/plans/:id` | Cookie owner | Plan snapshot, current evaluation, sources and update flag |
| POST `/plans/:id/answers` | `questionId`, `value`, `revision` | Updated plan; only current or already-answered question accepted |
| PATCH `/plans/:id` | `revision` and `language`, or `requirementId` + `checked`, or `stepId` + `completed` | Updated plan; stale revision returns 409 |
| DELETE `/plans/:id` | Empty body | Removes owned plan and document-match records |
| POST `/plans/:id/refresh` | Empty body | Creates new version-based plan, keeps old plan, resets checks |
| POST `/plans/:id/ask` | `question` | Selected cited passages, retrieval/AI method, warning; saves last 30 exchanges |
| POST `/plans/:id/document-check` | `documentType`, `text` (≤20,000 chars), `consent:true`, `synthetic:true` | Suggestions, confidence label, transient extracted fields; no automatic checks |
| GET `/account/export` | Signed-in user | Downloadable user and plan JSON; no password hash |
| DELETE `/account` | `password`, `confirmation:"DELETE"` | Removes user, plans, checks and sessions |

Plan `language`: `en`, `ur`, `roman`. Services: `cnic`, `passport`, `domicile`. Only published combinations can create plans. Evaluation returns `status`, `ready`, `percent`, `nextQuestion`, `requirements`, `missingIds`, `blockers`, `evidenceIssues`. Percent is checklist completeness, not probability of approval.

## Knowledge administrator routes

Every route checks the role loaded from MongoDB on the current request. Registering cannot grant administrator privileges.

| Method and route | Input/purpose |
|---|---|
| GET `/admin` | Sources, procedure versions, last 30 audit events and counts |
| POST `/admin/sources` | `key`, `title`, `url`, `serviceIds`, `excerpt`, optional `reviewNote`; creates draft |
| PUT `/admin/sources/:key` | Same fields plus `revision` (source `__v`); clears review on edit |
| POST `/admin/sources/:key/review` | `revision`, `status` (`reviewed`, `draft`, `conflict`), `note` (10+ chars) |
| POST `/admin/procedures` | `serviceId`, `scenario`, `spec`; creates next draft version |
| POST `/admin/procedures/:id/publish` | Validates non-illustrative rules and reviewed/fresh sources |

Procedure `spec` is defined in `server/validation.js`; use an existing seed as a complete example. It contains translated title/description/questions/requirements/steps, conditional blockers, source keys, official URL and fee/timing notes. Source reviews are human decisions; schema checks cannot independently prove official factual accuracy.

## Storage and operation

MongoDB stores users, sessions, procedure versions, sources, chunks, offices, plans, match metadata, indexing jobs and review audit. Raw document files/text are not saved. All plan operations include an owner predicate. Global government knowledge is shared across users. Sessions expire after 14 days; document-match metadata uses a 24-hour TTL. Guest plans are saved until explicitly deleted; there is no abandoned-plan cleanup schedule in this version.

The current rate limit implementation is per-process. Background embedding runs separately from normal API requests. API health does not probe external model services. Never use the test fixture server as the production backend.
