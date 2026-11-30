// UI TEST FIXTURES ONLY. Not a deployment mode, MongoDB replacement, or live AI service.
// This server is never imported by server/index.js or included in the production image.
import express from "express";
import { createServer } from "vite";
import { randomBytes } from "node:crypto";
import {
  services,
  scenarioLabels,
  sourceSeeds,
  procedureSeeds,
} from "../server/data/catalog.js";
import {
  evaluate,
  inferIntent,
  cleanAnswers,
  sourceIsFresh,
} from "../server/engine.js";
import { hashText } from "../server/retrieval.js";
import { matchDocument } from "../server/documents.js";
const app = express();
app.use(express.json());
const plans = new Map();
const sources = sourceSeeds.map((s) => ({
  ...s,
  // A fixture clock keeps UI tests independent of production evidence expiry.
  ...(s.reviewStatus === "reviewed"
    ? { lastVerified: new Date().toISOString() }
    : {}),
  contentHash: hashText(s.excerpt || ""),
  fresh: sourceIsFresh(s),
}));
const serialize = (p) => ({
  ...p,
  evaluation: evaluate(p, sources),
  sources: sources.filter((s) => p.snapshot.sourceKeys.includes(s.key)),
  updateAvailable: false,
});
app.get("/api/auth/session", (req, res) =>
  res.json({
    user: null,
    csrfToken: "ui-test-fixture-token",
    capabilities: { ai: false, retrieval: "keyword", fixture: true },
  }),
);
app.get("/api/services", (req, res) =>
  res.json({
    services: services.map((s) => ({
      ...s,
      sourceStatus: s.id === "passport" ? "reviewed" : "needs-review",
    })),
    scenarioLabels,
  }),
);
app.get("/api/sources", (req, res) => res.json({ sources }));
app.get("/api/plans", (req, res) =>
  res.json({
    plans: [...plans.values()].map(serialize),
    total: plans.size,
    page: 1,
  }),
);
app.post("/api/navigate", (req, res) =>
  res.json({
    ...inferIntent(req.body.text),
    ...(req.body.language ? { language: req.body.language } : {}),
  }),
);
app.post("/api/plans", (req, res) => {
  const b = req.body,
    proc = procedureSeeds.find(
      (p) => p.serviceId === b.serviceId && p.scenario === b.scenario,
    );
  if (!proc) return res.status(422).json({ error: "Unsupported scenario" });
  const p = {
    id: randomBytes(12).toString("hex"),
    serviceId: b.serviceId,
    scenario: b.scenario,
    language: b.language,
    goal: b.goal || "",
    snapshot: structuredClone(proc.spec),
    procedureVersion: 1,
    answers: b.location ? { location: b.location } : {},
    checklist: {},
    completedSteps: [],
    revision: 0,
    messages: [],
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  plans.set(p.id, p);
  res.status(201).json(serialize(p));
});
app.get("/api/plans/:id", (req, res) => {
  const p = plans.get(req.params.id);
  p
    ? res.json(serialize(p))
    : res.status(404).json({ error: "Test fixture plan not found" });
});
app.post("/api/plans/:id/answers", (req, res) => {
  const p = plans.get(req.params.id);
  p.answers = cleanAnswers(p.snapshot, {
    ...p.answers,
    [req.body.questionId]: req.body.value,
  });
  p.revision++;
  res.json(serialize(p));
});
app.patch("/api/plans/:id", (req, res) => {
  const p = plans.get(req.params.id),
    b = req.body;
  if (b.requirementId) p.checklist[b.requirementId] = b.checked;
  if (b.stepId)
    p.completedSteps = b.completed
      ? [...p.completedSteps, b.stepId]
      : p.completedSteps.filter((x) => x !== b.stepId);
  p.revision++;
  res.json(serialize(p));
});
app.post("/api/plans/:id/document-check", (req, res) => {
  const p = plans.get(req.params.id);
  res.json(
    matchDocument(
      req.body.text,
      req.body.documentType,
      evaluate(p, sources).requirements,
    ),
  );
});
app.post("/api/plans/:id/ask", (req, res) =>
  res.json({
    question: req.body.question,
    evidence: [],
    method: "test-fixture",
    aiMethod: "disabled",
  }),
);
app.get("/api/offices", (req, res) => res.json({ offices: [] }));
app.use("/api", (req, res) =>
  res.status(501).json({
    error:
      "This action requires the real MongoDB-backed API. UI fixtures do not implement authentication or administration.",
  }),
);
const vite = await createServer({
  server: { middlewareMode: true },
  appType: "spa",
});
app.use(vite.middlewares);
app.listen(5173, "0.0.0.0", () =>
  console.log(
    "UI-only fixture preview: http://localhost:5173 — NOT a live SaaS or database test.",
  ),
);
