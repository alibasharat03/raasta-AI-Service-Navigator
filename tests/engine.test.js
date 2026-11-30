import test from "node:test";
import assert from "node:assert/strict";
import {
  evaluate,
  cleanAnswers,
  inferIntent,
  sourceIsFresh,
} from "../server/engine.js";
import { specSchema } from "../server/validation.js";
import { procedureSeeds, sourceSeeds } from "../server/data/catalog.js";
import { matchDocument } from "../server/documents.js";
import { officialUrl, hashText, chunkText } from "../server/retrieval.js";
const now = new Date("2026-09-14T00:00:00Z");
const sources = sourceSeeds.map((s) => ({
  ...s,
  contentHash: hashText(s.excerpt || ""),
}));
const defaultAnswers = {
  citizen: "yes",
  ageGroup: "adult",
  location: "karachi",
  overseas: "no",
  governmentEmployee: "no",
  dualNational: "no",
  previousIssued: "no",
  identityUpdated: "yes",
  familyDocument: "yes",
  addressChange: "no",
  district: "south",
  existingDomicile: "no",
  addressDifference: "no",
};
const planFor = (key) => {
  const p = procedureSeeds.find((x) => x.key === key);
  return {
    snapshot: structuredClone(p.spec),
    answers: cleanAnswers(p.spec, defaultAnswers),
    checklist: {},
  };
};
const cases = [
  ["mera CNIC gum hogya hai, Karachi mein hun", "cnic", "lost", "roman"],
  ["My CNIC was stolen", "cnic", "lost", "en"],
  ["I need a new identity card", "cnic", "new", "en"],
  ["Renew my CNIC", "cnic", "renewal", "en"],
  ["CNIC address change", "cnic", "modification", "en"],
  ["میرا شناختی کارڈ گم ہو گیا ہے", "cnic", "lost", "ur"],
  ["پہلی شناختی درخواست", "cnic", "new", "ur"],
  ["Mujhe CNIC renew karna hai", "cnic", "renewal", "roman"],
  ["I need a new passport", "passport", "new", "en"],
  ["Renew my passport", "passport", "renewal", "en"],
  ["My passport is lost", "passport", "lost", "en"],
  ["Change my passport details", "passport", "modification", "en"],
  ["میرا پاسپورٹ گم ہے", "passport", "lost", "ur"],
  ["مجھے پاسپورٹ کی تجدید چاہیے", "passport", "renewal", "ur"],
  ["Mujhe passport renew karna hai", "passport", "renewal", "roman"],
  ["Naya passport banwana hai", "passport", "new", "roman"],
  ["I need a domicile", "domicile", "new", "en"],
  ["New domicile application", "domicile", "new", "en"],
  ["Change domicile address", "domicile", "modification", "en"],
  ["مجھے ڈومیسائل چاہیے", "domicile", "new", "ur"],
  ["ڈومیسائل پتہ تبدیل کرنا ہے", "domicile", "modification", "ur"],
  ["Mujhe domicile chahiye", "domicile", "new", "roman"],
  ["domicile in Karachi", "domicile", "new", "en"],
  ["domicile first application", "domicile", "new", "en"],
];
for (const [text, service, scenario, language] of cases)
  test(`Intent: ${text}`, () => {
    const i = inferIntent(text);
    assert.equal(i.serviceId, service);
    assert.equal(i.scenario, scenario);
    assert.equal(i.language, language);
  });
test("Ambiguous service is not silently chosen", () =>
  assert.equal(inferIntent("CNIC and passport").serviceId, null));
test("Unsupported goal remains unresolved", () =>
  assert.equal(
    inferIntent("I want to pay my electricity bill").serviceId,
    null,
  ));
test("No scenario guessed for a bare CNIC request", () =>
  assert.equal(inferIntent("CNIC please").scenario, null));
test("Damaged passport has its own scenario and no lost-document police rule", () => {
  assert.equal(inferIntent("My passport is damaged").scenario, "damaged");
  const requirements = evaluate(
    planFor("passport-damaged"),
    sources,
    now,
  ).requirements;
  assert.ok(requirements.some((r) => r.id === "previous-passport"));
  assert.ok(!requirements.some((r) => r.id === "police-report"));
  assert.ok(
    evaluate(planFor("passport-lost"), sources, now).requirements.some(
      (r) => r.id === "police-report",
    ),
  );
});
test("Damaged CNIC is not classified as lost", () => {
  assert.equal(inferIntent("میرا شناختی کارڈ خراب ہے").scenario, "damaged");
});
test("Negated loss requires clarification", () => {
  assert.equal(inferIntent("My passport is not lost").scenario, null);
  assert.equal(inferIntent("Mera CNIC gum nahi").scenario, null);
});
test("An empty mandatory checklist cannot be Ready even for a reviewed source", () => {
  const p = planFor("passport-new");
  p.snapshot.requirements = [];
  assert.equal(evaluate(p, sources, now).ready, false);
  assert.equal(specSchema.safeParse(p.snapshot).success, false);
  p.snapshot.requirements = [
    { ...planFor("passport-new").snapshot.requirements[0], required: false },
  ];
  assert.equal(specSchema.safeParse(p.snapshot).success, false);
});
test("Synthetic field extraction masks the full identity reference", () => {
  const r = matchDocument(
    "SPECIMEN CNIC\nName: Sample Person\nExpiry: 2030-01-01\n12345-1234567-1",
    "valid-identity",
    planFor("passport-new").snapshot.requirements,
  );
  assert.equal(r.extractedFields.name, "Sample Person");
  assert.equal(r.extractedFields.expiry, "2030-01-01");
  assert.equal(r.extractedFields.referenceMasked, "•••••••••5671");
  assert.ok(!JSON.stringify(r).includes("12345-1234567-1"));
});
for (const p of procedureSeeds)
  test(`Schema and translations: ${p.key}`, () =>
    assert.ok(specSchema.parse(p.spec)));
test("Passport missing required documents is not ready", () =>
  assert.equal(
    evaluate(planFor("passport-renewal"), sources, now).status,
    "not-ready",
  ));
test("Passport ready only after all mandatory items confirmed", () => {
  const p = planFor("passport-renewal");
  p.checklist = Object.fromEntries(
    evaluate(p, sources, now).requirements.map((r) => [r.id, true]),
  );
  assert.equal(evaluate(p, sources, now).status, "ready");
});
test("Conditional NOC appears for government employee", () => {
  const p = planFor("passport-new");
  p.answers.governmentEmployee = "yes";
  assert.ok(evaluate(p, sources, now).requirements.some((r) => r.id === "noc"));
});
test("NOC is absent for non-government employee", () =>
  assert.ok(
    !evaluate(planFor("passport-new"), sources, now).requirements.some(
      (r) => r.id === "noc",
    ),
  ));
test("Foreign passport only required for dual nationality", () => {
  const p = planFor("passport-new");
  p.answers.dualNational = "yes";
  assert.ok(
    evaluate(p, sources, now).requirements.some(
      (r) => r.id === "foreign-passport",
    ),
  );
});
test("A missing previous passport prevents readiness", () => {
  const p = planFor("passport-renewal");
  p.checklist = { "valid-identity": true };
  assert.deepEqual(evaluate(p, sources, now).missingIds, ["previous-passport"]);
});
test("Unknown government employment needs clarification", () => {
  const p = planFor("passport-new");
  p.answers.governmentEmployee = "unknown";
  assert.equal(evaluate(p, sources, now).status, "needs-review");
});
test("Minors are referred rather than incorrectly approved", () => {
  const p = planFor("passport-new");
  p.answers.ageGroup = "minor";
  assert.equal(evaluate(p, sources, now).status, "needs-review");
});
test("Overseas passport cases are referred", () => {
  const p = planFor("passport-renewal");
  p.answers.overseas = "yes";
  assert.equal(evaluate(p, sources, now).status, "needs-review");
});
test("Modification waits for updated identity particulars", () => {
  const p = planFor("passport-modification");
  p.answers.identityUpdated = "no";
  assert.equal(evaluate(p, sources, now).status, "needs-review");
});
test("Unanswered interview overrides document percentage", () => {
  const p = planFor("passport-new");
  p.answers = {};
  p.checklist = { "valid-identity": true };
  assert.equal(evaluate(p, sources, now).status, "interview");
});
test("CNIC sample cannot become Ready even with every item checked", () => {
  const p = planFor("cnic-lost");
  p.checklist = Object.fromEntries(
    p.snapshot.requirements.map((r) => [r.id, true]),
  );
  assert.equal(evaluate(p, sources, now).status, "needs-verification");
});
test("Domicile sample cannot become Ready", () => {
  const p = planFor("domicile-new");
  p.checklist = Object.fromEntries(
    p.snapshot.requirements.map((r) => [r.id, true]),
  );
  assert.equal(evaluate(p, sources, now).status, "needs-verification");
});
test("A different domicile district needs review", () => {
  const p = planFor("domicile-new");
  p.answers.district = "other";
  assert.equal(evaluate(p, sources, now).status, "needs-review");
});
test("Existing domicile is an exception", () => {
  const p = planFor("domicile-new");
  p.answers.existingDomicile = "yes";
  assert.equal(evaluate(p, sources, now).status, "needs-review");
});
test("Address mismatch is an exception", () => {
  const p = planFor("domicile-new");
  p.answers.addressDifference = "yes";
  assert.equal(evaluate(p, sources, now).status, "needs-review");
});
test("Changing location removes stale conditional district answer", () => {
  const p = planFor("domicile-new");
  p.answers.location = "lahore";
  assert.equal(cleanAnswers(p.snapshot, p.answers).district, undefined);
});
test("Revoked evidence invalidates readiness", () => {
  const p = planFor("passport-new");
  const s = sources.map((s) => ({ ...s, reviewStatus: "draft" }));
  assert.equal(evaluate(p, s, now).status, "needs-verification");
});
test("Stale evidence invalidates readiness", () =>
  assert.equal(
    sourceIsFresh({ ...sources[1], lastVerified: "2020-01-01" }, now),
    false,
  ));
test("Future review date is not trusted", () =>
  assert.equal(
    sourceIsFresh({ ...sources[1], lastVerified: "2030-01-01" }, now),
    false,
  ));
test("Changed evidence requires refreshing a saved plan", () => {
  const p = planFor("passport-new");
  p.sourceHashes = { "dgip-adult": "old-hash" };
  assert.ok(evaluate(p, sources, now).evidenceIssues.includes("dgip-adult"));
});
test("Unknown answer values are stripped", () => {
  const p = planFor("passport-new");
  assert.equal(
    cleanAnswers(p.snapshot, { citizen: "invalid" }).citizen,
    undefined,
  );
});
test("Unknown checklist IDs cannot satisfy requirements", () => {
  const p = planFor("passport-new");
  p.checklist = { "invented-document": true };
  assert.equal(evaluate(p, sources, now).percent, 0);
});
test("Document match requires explicit synthetic marker", () => {
  const p = planFor("passport-new");
  assert.equal(
    matchDocument(
      "CNIC identity card",
      "valid-identity",
      p.snapshot.requirements,
    ).suggestedRequirementIds.length,
    0,
  );
});
test("Synthetic match is suggestion-only", () => {
  const p = planFor("passport-new");
  const m = matchDocument(
    "SYNTHETIC DEMO CNIC identity",
    "valid-identity",
    p.snapshot.requirements,
  );
  assert.deepEqual(m.suggestedRequirementIds, ["valid-identity"]);
  assert.equal(m.confidence, "suggestion-only");
  assert.deepEqual(p.checklist, {});
});
test("Different document does not match", () => {
  const p = planFor("passport-renewal");
  assert.equal(
    matchDocument(
      "SYNTHETIC passport",
      "valid-identity",
      p.snapshot.requirements,
    ).suggestedRequirementIds.length,
    0,
  );
});
test("Source allowlist rejects arbitrary domains and credentials", () => {
  for (const url of [
    "http://dgip.gov.pk",
    "https://dgip.gov.pk.evil.test",
    "https://localhost",
    "https://127.0.0.1",
    "https://user:secret@dgip.gov.pk",
    "https://dgip.gov.pk:444",
  ])
    assert.equal(officialUrl(url), false, url);
  assert.ok(officialUrl("https://dgip.gov.pk/passport/ordinary-passport.php"));
});
test("Chunking is bounded and overlapping", () => {
  const chunks = chunkText(
    Array.from({ length: 600 }, (_, i) => `word${i}`).join(" "),
  );
  assert.equal(chunks.length, 4);
  assert.ok(chunks[0].includes("word180"));
  assert.ok(chunks[1].startsWith("word180"));
});
test("Procedure rejects missing citations", () => {
  const s = structuredClone(procedureSeeds[0].spec);
  s.requirements[0].sourceKey = "unknown";
  assert.equal(specSchema.safeParse(s).success, false);
});
test("Procedure rejects conditional cycles", () => {
  const s = structuredClone(procedureSeeds[0].spec);
  s.questions[0].when = { field: "ageGroup", eq: "adult" };
  assert.equal(specSchema.safeParse(s).success, false);
});
