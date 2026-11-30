# Requirements traceability

Baseline: `Government_Service_AI_Assistant_Project_Document(1).pdf`, five pages, plus the user's explicit MERN and SaaS requirements. The supplied stack recommendations were suggestions; React/Express/MongoDB/Node implement the user's chosen stack. SaaS adds private accounts and hosted delivery, without adding payment systems the document explicitly deprioritizes.

“Implemented” below means source code exists, not that every external integration has passed live acceptance. The document's definition of done is **not yet fully met**: three independently verified, deployed service journeys still need official content and live-system acceptance. Missing evidence is surfaced rather than silently replaced with invented official facts.

| Baseline requirement | Implementation | Remaining acceptance |
|---|---|---|
| Citizen goal in natural language | Home goal input; validated AI intent extraction or explicitly labeled rule matcher | Live Alibaba intent evaluation |
| English, Urdu, Roman Urdu | Three-language main citizen UI and translated procedure labels; Urdu RTL | Native-speaker review and browser usability; admin/technical errors and source-language excerpts remain English where appropriate |
| Adaptive situation interview | Ordered questions with conditional branches and answer pruning | Real Mongo/browser journeys |
| Service/scenario resolution | Three services, 12 version-one scenario procedures; uncertain/multiple service input prompts a selection | Review uncovered expressions and unusual cases |
| CNIC new/renewal/lost/damaged/modification | Five scenario flows, family-document and address exceptions | Complete NADRA evidence could not be accessed; illustrative rules cannot be verified Ready |
| Passport new/renewal/basic eligibility | Adult in-person identity/previous-document/NOC/dual-national branches; loss, damage, modifications distinct | Independent source/rule review; live end-to-end test; specialized cases go to review |
| Domicile eligibility and location | Karachi South pilot, district/current-address/existing-domicile exceptions | Official district procedure required; seeded checklist remains illustrative |
| Official-source RAG | Approved-host ingestion, chunks, hashes, metadata, vector-index script, optional semantic retrieval, AI evidence-ID selection | Provider credentials, Atlas vector index and retrieval quality evaluation |
| Hybrid decision architecture | Model extracts intent/selects evidence; validated translated rule snapshots generate plans and decisions | Evaluate provider errors and multilingual retrieval on a labeled dataset |
| Structured versioned knowledge | Procedure embeds questions/rules/requirements/steps, linked sources; Mongo Office/Source/Plan/DocumentCheck models | Broader content coverage, human review |
| Eligibility and requirements | Deterministic conditions; unknown/minor/overseas/unsupported cases fail closed | Official eligibility accuracy metrics still pending |
| Fees and processing times | Explicit source-backed note fields; no unsupported numerical promises | Resolve DGI&P timing conflict and verify current fees |
| Personalized checklist | Required/conditional documents with explicit user confirmation and missing-item list | Live persistence and multi-device test |
| Visual action timeline | Ordered steps, completion controls, source references and full print view | Visual/browser/print acceptance |
| Am I Ready? | Interview, needs-review, needs-verification, not-ready and ready states; zero/unsupported checklists cannot be Ready | Curated official-ground-truth readiness evaluation |
| Source title and last-verified date | Source cards, approved state, age and conflict warnings | Monitor and re-review real government content |
| Official application routing | Approved official links; no artificial submission | Verify links in target deployment |
| Office information | Two Karachi directory references, service/city filter and explicit missing-directory state | Verified addresses, contact/hours and expanded districts; no nearest-office geolocation claimed |
| Document OCR/extraction | Browser Tesseract PNG/JPEG, PDF text and TXT; editable OCR; synthetic name/expiry/masked reference | Real browser OCR in English/Urdu, including noisy images |
| Checklist matching | Selected-type keyword suggestions; user decides checklist confirmation | Labeled synthetic document accuracy evaluation |
| Minimal sensitive retention | No raw document/image/extracted text persistence; match metadata TTL; account export/delete; ID redaction in goal/questions | Live TTL observation, deletion/backup policy review |
| Saved progress (P2) | Guest Mongo session; account transfer on sign-in; owned persistent plans and checklist/step revisions | DB integration and two-browser isolation acceptance |
| Procedure updates (P2) | Manual ingestion detects content hashes; stale/changed evidence blocks readiness; new-version refresh preserves old plan | No scheduled crawler or autonomous change monitoring is claimed |
| At least 20–50 realistic cases; five/service | 24 curated multilingual intent scenarios, eight/service, plus decision/security edge tests | These are not a complete labeled official-outcome evaluation set |
| Evaluation targets ≥90%, critical grounding 100% | Test harness and deterministic assertions exist | No claim that live AI, document accuracy or official grounding targets have been met |
| Clean under-four-minute demo | Focused home/interview/checklist/timeline/source workflow; sample document included | Timed usability rehearsal and browser review still pending |
| SaaS account separation | Owner-filtered plan operations, Mongo-backed sessions, citizen/admin roles | Adversarial multi-account persistence testing on real DB |
| Practical deployment | Node24 start/build, Dockerfile and local Compose; indexing worker | Hosting account, MongoDB connection, HTTPS and AI credentials needed |

## Original optional scope

Driving Licence, Birth/B-Form, voice input, autonomous tool-calling and government status tracking remain optional and are not implemented. There is no government submission integration. The project retains the original three-service focus. The small knowledge review screen serves source quality; there is no unrelated business dashboard, social feed or billing system.

## Official evidence register at delivery

- NADRA CNIC: [official CNIC page](https://www.nadra.gov.pk/identity/identity-cnic). Access returned HTTP 403 during source review. No workaround was used and detailed rules remain unverified.
- Passport: [DGI&P ordinary passport guidance](https://dgip.gov.pk/passport/ordinary-passport.php). Adult-document flow informed the curated seed. Conflicting delivery-time statements are recorded, not converted into a timing promise.
- Domicile: [Commissioner Karachi district directory](https://commissionerkarachi.gos.pk/dc-office). It establishes a district-directory route, not a complete domicile procedure. The linked Karachi South site was unavailable during review.

Official review date for accessible seed evidence: 13 September 2026. A source URL alone is not proof that every rule is correct. Administrators must check the rule-to-evidence mapping before publishing new verified procedures.
