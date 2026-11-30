# Validation record and live acceptance

Build date: 13 September 2026. Runtime used for local checks: Node.js 24.19.0. This is an explicit record of what was and was not verified; source completion is not equivalent to production acceptance.

## Observed results

| Check | Result | Scope |
|---|---|---|
| Dependency installation | Successful installation; exact direct versions and lockfile included | Reproducible dependency set; no vulnerability audit claim |
| `npm run build` | Passed | React production compilation and OCR asset copying; not visual correctness |
| `npm test` | 85 tests: 84 passed, 0 failed, 1 skipped | 24 intent examples plus schemas, readiness branches, source freshness/hashes, document matching and API middleware security |
| Real MongoDB startup / integration attempt | Blocked | Downloaded mongod exited with `open: Operation not permitted`; no live MongoDB acceptance claimed |
| Browser localhost visit | Blocked | Browser returned `net::ERR_BLOCKED_BY_CLIENT`; no screenshot, mobile visual or OCR runtime acceptance claimed |
| Browser fixture suite | Written, not executed | Five journeys across two viewports; fixture data, not live accounts/AI |
| Alibaba model / embedding APIs | Not executed | No credentials supplied |
| Atlas vector-index creation and query | Not executed | No Atlas connection supplied |
| Docker image / Compose startup | Not executed | Docker runtime unavailable in build environment |
| Production deployment / load benchmark | Not executed | No compatible hosting account/database configured |

The security suite uses a test-only session store for isolated middleware assertions. The production server always uses MongoDB sessions and returns database-unavailable errors rather than substituting fixtures.

The 24 intent examples passed for the deterministic matcher (eight examples per service). This is a small curated regression set, not measured real-world AI accuracy. The PDF's ≥90% identification/document/readiness and 100% critical-grounding targets are acceptance goals, **not achieved production metrics**. CNIC and domicile evidence gaps prevent a complete official-grounding claim.

## Run the suites on a supported development machine

```bash
npm ci
npm test
npm run build
npm run test:integration
npx playwright install chromium
npm run test:e2e
```

The integration suite creates a dedicated real temporary MongoDB database, exercises ownership isolation, guest-to-account transfer, saved checks and stale revision conflicts, then stops it. It never uses your configured production database. Reviewed source timestamps are adjusted only inside its test database to isolate readiness logic from calendar expiry.

Stop any development server on port 5173 before `test:e2e`; the browser suite starts its own explicitly labeled fixture server. A successful fixture run verifies UI interactions, not MongoDB persistence or AI operation. Run the following acceptance checklist against the actual production-shaped API too.

## Required real-system acceptance

1. Configure a disposable MongoDB database, seed, start the built app, and verify `/api/health` says connected. Restart the server and confirm saved plans persist.
2. In browser A create a guest passport plan; answer the supported adult interview and check two required renewal documents. Confirm readiness changes. Register and confirm the guest plan transfers to the account.
3. In browser B create a different account. Attempt to open/change/delete/export browser A's plan. Each unowned operation must return 404/403 and reveal no plan data. Confirm ordinary users cannot use admin routes.
4. Exercise login/logout, password change and old-session invalidation. Download an account export; then delete a disposable account and verify its plans/checks/sessions are removed. Observe the document-match TTL with no raw file/text stored.
5. Finish all three service interviews, including lost/damaged CNIC, address differences, unknown eligibility, a non-pilot domicile district, lost passport and dual-national/government-employee documents. CNIC/domicile must remain unverified until reviewed real procedures are published.
6. As administrator ingest/edit a source, record its review and publish a new valid procedure. Editing a source must clear review; old plans must stop being verified Ready. Refresh into a new plan; previous confirmations must not carry over silently. Verify simultaneous stale edits return a conflict.
7. With Alibaba enabled, test English/Urdu/Roman Urdu, ambiguous and negated goals. Verify actual provider responses and timeouts. Build the Atlas vector index and check retrieval against reviewed chunks, including empty/irrelevant evidence, stale sources and source-content changes. Turn the provider off and confirm errors/fallback labels are truthful.
8. Use only synthetic images/text. Verify English and Urdu OCR, correction, transient extraction and checklist suggestions. Try an invalid type, oversize image, scanned PDF and a document without a synthetic marker. A match must not automatically confirm a requirement.
9. Check mobile layouts, keyboard navigation, focus in dialogs, Urdu RTL, full printed checklist/timeline/sources and a timed four-minute demo.
10. Review every critical published rule against official ground truth. Add 20–50 complete labeled scenarios (five or more per service) with expected intent, required documents, eligibility, readiness and citations. Compute accuracy separately for each metric; do not count a source URL as verified claim grounding.

## Local performance sample

After starting the real API locally, run `npm run test:load`. This sends a bounded 100-request sample with concurrency 10 to local health only and reports failures/latency. It is not a capacity, uptime or authenticated-journey benchmark. Obtain explicit authorization before load testing a remote host.

## Release blockers still open

- Complete verified NADRA and district-specific domicile knowledge, including fees/time when supported.
- Pass real DB, browser, OCR, AI and vector acceptance on the target runtime.
- Supply/configure compatible Node hosting, MongoDB, HTTPS and provider secrets.
- Review target-host backups, proxy trust and rate limiting before public traffic.

No live URL, successful deployment, general accuracy percentage, universal document authenticity check or government application submission is claimed.
