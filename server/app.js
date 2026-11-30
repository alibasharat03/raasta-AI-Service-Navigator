import express from "express";
import helmet from "helmet";
import session from "express-session";
import { MongoStore } from "connect-mongo";
import { rateLimit } from "express-rate-limit";
import mongoose from "mongoose";
import argon2 from "argon2";
import { randomBytes, randomUUID } from "node:crypto";
import path from "node:path";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { config, validateConfig } from "./config.js";
import {
  User,
  Plan,
  Source,
  Procedure,
  DocumentCheck,
  Audit,
  Chunk,
  Office,
  IndexJob,
} from "./models.js";
import { services, scenarioLabels } from "./data/catalog.js";
import { evaluate, cleanAnswers, sourceIsFresh } from "./engine.js";
import { extractIntent, selectEvidence } from "./ai.js";
import { retrieve, officialUrl, hashText, indexSource } from "./retrieval.js";
import { matchDocument } from "./documents.js";
import {
  specSchema,
  languageSchema,
  serviceSchema,
  answerSchema,
} from "./validation.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const error = (status, message) =>
  Object.assign(new Error(message), { status });
const publicUser = (u) =>
  u ? { id: String(u._id), name: u.name, email: u.email, role: u.role } : null;
const redact = (text) =>
  text
    .replace(/\b\d{5}[- ]?\d{7}[- ]?\d\b/g, "[identity number removed]")
    .replace(/\b[A-Z]{2}\d{7}\b/gi, "[passport number removed]");
const signInSchema = z
  .object({
    email: z
      .string()
      .email()
      .max(254)
      .transform((v) => v.toLowerCase()),
    password: z.string().min(12).max(128),
  })
  .strict();
const newPlanSchema = z
  .object({
    serviceId: serviceSchema,
    scenario: z.enum(["new", "renewal", "lost", "damaged", "modification"]),
    language: languageSchema.default("en"),
    goal: z.string().max(2000).default(""),
    location: z
      .enum(["karachi", "lahore", "islamabad", "other"])
      .nullable()
      .optional(),
  })
  .strict();
const sourceInput = z
  .object({
    key: z.string().regex(/^[a-z][a-z0-9-]{1,63}$/),
    title: z.string().min(3).max(200),
    url: z
      .string()
      .url()
      .refine(officialUrl, "Use an approved official HTTPS URL"),
    serviceIds: z.array(serviceSchema).min(1),
    excerpt: z.string().max(50000),
    reviewNote: z.string().max(2000).default(""),
  })
  .strict();
function newVisitor(req) {
  if (!req.session.owner) req.session.owner = `anon:${randomUUID()}`;
  if (!req.session.csrf) req.session.csrf = randomBytes(24).toString("hex");
}
async function planResponse(doc) {
  const p = typeof doc.toObject === "function" ? doc.toObject() : doc;
  const sources = await Source.find({
    key: { $in: p.snapshot.sourceKeys },
  }).lean();
  const latest = await Procedure.findOne({
    key: `${p.serviceId}-${p.scenario}`,
    state: "published",
  })
    .sort({ version: -1 })
    .lean();
  const { owner, ...safe } = p;
  return {
    ...safe,
    id: String(p._id),
    evaluation: evaluate(p, sources),
    sources: sources.map((s) => ({ ...s, fresh: sourceIsFresh(s) })),
    updateAvailable: !!latest && latest.version > p.procedureVersion,
  };
}
export function createApp({ testStore } = {}) {
  validateConfig();
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", process.env.TRUST_PROXY === "1" ? 1 : false);
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          "default-src": ["'self'"],
          "script-src": ["'self'", "'wasm-unsafe-eval'"],
          "worker-src": ["'self'", "blob:"],
          "connect-src": [
            "'self'",
            "https://cdn.jsdelivr.net",
            "https://tessdata.projectnaptha.com",
          ],
          "img-src": ["'self'", "data:", "blob:"],
          "style-src": ["'self'", "'unsafe-inline'"],
          "font-src": ["'self'"],
          "object-src": ["'none'"],
          "base-uri": ["'self'"],
          "frame-ancestors": ["'none'"],
          ...(config.production ? {} : { "upgrade-insecure-requests": null }),
        },
      },
    }),
  );
  app.get("/api/health", (req, res) =>
    res.status(mongoose.connection.readyState === 1 ? 200 : 503).json({
      status:
        mongoose.connection.readyState === 1 ? "ok" : "database-unavailable",
      database:
        mongoose.connection.readyState === 1 ? "connected" : "disconnected",
      ai: config.aiEnabled ? "configured-not-probed" : "not-configured",
      retrieval: config.vectorEnabled ? "vector" : "keyword",
    }),
  );
  app.use(
    "/api",
    rateLimit({
      windowMs: 60_000,
      limit: 180,
      standardHeaders: "draft-8",
      legacyHeaders: false,
      message: { error: "Too many requests. Please wait a minute." },
    }),
  );
  app.use(express.json({ limit: "100kb" }));
  if (!testStore)
    app.use("/api", (req, res, next) =>
      mongoose.connection.readyState === 1
        ? next()
        : res.status(503).json({
            error: "Database unavailable. Your progress has not been changed.",
          }),
    );
  const store =
    testStore ||
    MongoStore.create({
      mongoUrl: config.mongo,
      collectionName: "sessions",
      ttl: 14 * 86400,
    });
  app.locals.sessionStore = store;
  app.use(
    "/api",
    session({
      name: "raasta.sid",
      secret: config.secret,
      resave: false,
      saveUninitialized: false,
      store,
      cookie: {
        httpOnly: true,
        secure: config.production,
        sameSite: "lax",
        maxAge: 14 * 86400000,
      },
    }),
  );
  app.use("/api", async (req, res, next) => {
    res.set("Cache-Control", "no-store");
    newVisitor(req);
    if (req.session.userId) {
      req.user = await User.findById(req.session.userId);
      if (!req.user)
        return req.session.destroy(() =>
          res.status(401).json({ error: "Session expired. Sign in again." }),
        );
    }
    if (!["GET", "HEAD", "OPTIONS"].includes(req.method)) {
      if (req.get("origin") && req.get("origin") !== config.origin)
        return next(error(403, "Request origin is not allowed."));
      if (req.get("x-csrf-token") !== req.session.csrf)
        return next(
          error(403, "Security token expired. Refresh the page and try again."),
        );
    }
    next();
  });
  const requireUser = (req, res, next) =>
    req.user ? next() : next(error(401, "Please sign in."));
  const requireAdmin = (req, res, next) =>
    req.user?.role === "admin"
      ? next()
      : next(error(403, "Administrator access required."));
  const authLimit = rateLimit({
    windowMs: 15 * 60_000,
    limit: 15,
    skipSuccessfulRequests: true,
    message: { error: "Too many sign-in attempts. Try again later." },
  });
  const aiLimit = rateLimit({
    windowMs: 60_000,
    limit: 20,
    message: { error: "Please wait before starting another AI request." },
  });
  async function owned(req) {
    if (!mongoose.isValidObjectId(req.params.id))
      throw error(404, "Plan not found.");
    const p = await Plan.findOne({
      _id: req.params.id,
      owner: req.session.owner,
    });
    if (!p) throw error(404, "Plan not found.");
    return p;
  }
  async function rotateLogin(req, u) {
    const oldOwner = req.session.owner;
    await new Promise((resolve, reject) =>
      req.session.regenerate((e) => (e ? reject(e) : resolve())),
    );
    req.session.owner = `user:${u._id}`;
    req.session.userId = String(u._id);
    newVisitor(req);
    if (oldOwner?.startsWith("anon:")) {
      await Plan.updateMany(
        { owner: oldOwner },
        { $set: { owner: req.session.owner } },
      );
      await DocumentCheck.updateMany(
        { owner: oldOwner },
        { $set: { owner: req.session.owner } },
      );
    }
    await new Promise((resolve, reject) =>
      req.session.save((e) => (e ? reject(e) : resolve())),
    );
  }
  async function saveRevision(plan, revision, changes) {
    if (plan.revision !== revision)
      throw error(
        409,
        "This plan changed in another tab. Reload it before saving.",
      );
    const updated = await Plan.findOneAndUpdate(
      { _id: plan._id, owner: plan.owner, revision },
      { $set: changes, $inc: { revision: 1 } },
      { new: true },
    );
    if (!updated)
      throw error(
        409,
        "This plan changed in another tab. Reload it before saving.",
      );
    return updated;
  }
  app.get("/api/auth/session", (req, res) =>
    res.json({
      user: publicUser(req.user),
      csrfToken: req.session.csrf,
      capabilities: {
        ai: config.aiEnabled,
        retrieval: config.vectorEnabled ? "vector" : "keyword",
      },
    }),
  );
  app.post("/api/auth/register", authLimit, async (req, res) => {
    const body = signInSchema
      .extend({ name: z.string().trim().min(2).max(80) })
      .parse(req.body);
    if (await User.exists({ email: body.email }))
      throw error(
        409,
        "Unable to create account. Try signing in with this email.",
      );
    const u = await User.create({
      name: body.name,
      email: body.email,
      passwordHash: await argon2.hash(body.password, { type: argon2.argon2id }),
    });
    await rotateLogin(req, u);
    res.status(201).json({ user: publicUser(u), csrfToken: req.session.csrf });
  });
  app.post("/api/auth/login", authLimit, async (req, res) => {
    const body = signInSchema.parse(req.body);
    const u = await User.findOne({ email: body.email }).select("+passwordHash");
    // Equal-cost password work also occurs for unknown accounts.
    const dummy = (app.locals.dummyHash ||= await argon2.hash(
      randomBytes(24).toString("hex"),
    ));
    if (!(await argon2.verify(u?.passwordHash || dummy, body.password)) || !u)
      throw error(401, "Email or password is incorrect.");
    await rotateLogin(req, u);
    res.json({ user: publicUser(u), csrfToken: req.session.csrf });
  });
  app.post("/api/auth/logout", (req, res) =>
    req.session.destroy((e) => {
      if (e) return res.status(500).json({ error: "Could not sign out." });
      res.clearCookie("raasta.sid", {
        httpOnly: true,
        secure: config.production,
        sameSite: "lax",
      });
      res.json({ ok: true });
    }),
  );
  app.patch("/api/auth/profile", requireUser, async (req, res) => {
    const body = z
      .object({ name: z.string().trim().min(2).max(80) })
      .strict()
      .parse(req.body);
    req.user.name = body.name;
    await req.user.save();
    res.json({ user: publicUser(req.user) });
  });
  app.post("/api/auth/password", requireUser, authLimit, async (req, res) => {
    const b = z
      .object({
        currentPassword: z.string().max(128),
        newPassword: z.string().min(12).max(128),
      })
      .strict()
      .parse(req.body);
    const u = await User.findById(req.user._id).select("+passwordHash");
    if (!(await argon2.verify(u.passwordHash, b.currentPassword)))
      throw error(400, "Current password is incorrect.");
    u.passwordHash = await argon2.hash(b.newPassword);
    await u.save();
    await mongoose.connection
      .collection("sessions")
      .deleteMany({ session: { $regex: `"userId":"${u._id}"` } });
    await rotateLogin(req, u);
    res.json({ ok: true, csrfToken: req.session.csrf });
  });
  app.get("/api/offices", async (req, res) => {
    const serviceId = serviceSchema.parse(req.query.serviceId);
    const city = z
      .string()
      .max(80)
      .parse(req.query.city || "")
      .toLowerCase();
    const offices = await Office.find({
      serviceIds: serviceId,
      ...(city ? { city } : {}),
    }).lean();
    res.json({ offices });
  });
  app.get("/api/services", async (req, res) => {
    const q = z
      .string()
      .max(80)
      .parse(req.query.q || "")
      .toLowerCase();
    const list = services.filter((s) =>
      JSON.stringify(s).toLowerCase().includes(q),
    );
    const sources = await Source.find().lean();
    res.json({
      services: list.map((s) => ({
        ...s,
        sourceStatus:
          sources.some((x) => x.serviceIds.includes(s.id)) &&
          sources
            .filter((x) => x.serviceIds.includes(s.id))
            .every((x) => sourceIsFresh(x))
            ? "reviewed"
            : "needs-review",
      })),
      scenarioLabels,
    });
  });
  app.get("/api/sources", async (req, res) =>
    res.json({
      sources: (await Source.find().lean()).map((s) => ({
        ...s,
        fresh: sourceIsFresh(s),
      })),
    }),
  );
  app.post("/api/navigate", aiLimit, async (req, res) => {
    const body = z
      .object({
        text: z.string().min(2).max(2000),
        language: languageSchema.optional(),
      })
      .strict()
      .parse(req.body);
    const intent = await extractIntent(redact(body.text));
    res.json({
      ...intent,
      ...(body.language ? { language: body.language } : {}),
    });
  });
  app.post("/api/plans", async (req, res) => {
    const b = newPlanSchema.parse(req.body);
    const procedure = await Procedure.findOne({
      serviceId: b.serviceId,
      scenario: b.scenario,
      state: "published",
    }).sort({ version: -1 });
    if (!procedure)
      throw error(
        422,
        "This scenario is not published. Choose a supported service.",
      );
    const sources = await Source.find({
      key: { $in: procedure.spec.sourceKeys },
    }).lean();
    const p = await Plan.create({
      owner: req.session.owner,
      serviceId: b.serviceId,
      scenario: b.scenario,
      language: b.language,
      goal: redact(b.goal),
      answers: b.location ? { location: b.location } : {},
      procedureId: procedure._id,
      procedureVersion: procedure.version,
      snapshot: procedure.spec,
      sourceHashes: Object.fromEntries(
        sources.map((s) => [s.key, hashText(s.excerpt || "")]),
      ),
    });
    res.status(201).json(await planResponse(p));
  });
  app.get("/api/plans", async (req, res) => {
    const page = z.coerce
      .number()
      .int()
      .min(1)
      .max(1000)
      .parse(req.query.page || 1);
    const docs = await Plan.find({ owner: req.session.owner })
      .sort({ updatedAt: -1 })
      .skip((page - 1) * 20)
      .limit(20);
    res.json({
      plans: await Promise.all(docs.map(planResponse)),
      total: await Plan.countDocuments({ owner: req.session.owner }),
      page,
    });
  });
  app.get("/api/plans/:id", async (req, res) =>
    res.json(await planResponse(await owned(req))),
  );
  app.post("/api/plans/:id/answers", async (req, res) => {
    const b = answerSchema.parse(req.body);
    const p = await owned(req);
    const current = evaluate(p, []);
    const q = p.snapshot.questions.find((q) => q.id === b.questionId);
    if (!q || (!current.answers[q.id] && current.nextQuestion?.id !== q.id))
      throw error(422, "Answer the current question first.");
    if (!q.options.some((o) => o.value === b.value))
      throw error(422, "Choose one of the available answers.");
    const answers = cleanAnswers(p.snapshot, {
      ...p.answers,
      [b.questionId]: b.value,
    });
    const allowed = new Set(
      p.snapshot.requirements
        .filter((r) => !r.when || answers[r.when.field] === r.when.eq)
        .map((r) => r.id),
    );
    const checklist = Object.fromEntries(
      Object.entries(p.checklist || {}).filter(([k]) => allowed.has(k)),
    );
    const next = await saveRevision(p, b.revision, { answers, checklist });
    res.json(await planResponse(next));
  });
  app.patch("/api/plans/:id", async (req, res) => {
    const b = z
      .object({
        revision: z.number().int().nonnegative(),
        language: languageSchema.optional(),
        requirementId: z.string().max(64).optional(),
        checked: z.boolean().optional(),
        stepId: z.string().max(64).optional(),
        completed: z.boolean().optional(),
      })
      .strict()
      .parse(req.body);
    const p = await owned(req);
    const changes = {};
    if (b.language) changes.language = b.language;
    if (b.requirementId) {
      if (typeof b.checked !== "boolean")
        throw error(422, "A checkbox value is required.");
      if (!evaluate(p, []).requirements.some((r) => r.id === b.requirementId))
        throw error(422, "Unknown checklist item.");
      changes.checklist = { ...p.checklist, [b.requirementId]: b.checked };
    }
    if (b.stepId) {
      if (
        typeof b.completed !== "boolean" ||
        !p.snapshot.steps.some((s) => s.id === b.stepId)
      )
        throw error(422, "Unknown step.");
      changes.completedSteps = [
        ...new Set(
          b.completed
            ? [...p.completedSteps, b.stepId]
            : p.completedSteps.filter((id) => id !== b.stepId),
        ),
      ];
    }
    res.json(await planResponse(await saveRevision(p, b.revision, changes)));
  });
  app.delete("/api/plans/:id", async (req, res) => {
    const p = await owned(req);
    await DocumentCheck.deleteMany({ planId: p._id, owner: p.owner });
    await p.deleteOne();
    res.json({ ok: true });
  });
  app.post("/api/plans/:id/refresh", async (req, res) => {
    const p = await owned(req);
    const current = await Procedure.findOne({
      serviceId: p.serviceId,
      scenario: p.scenario,
      state: "published",
    }).sort({ version: -1 });
    if (!current) throw error(422, "No published procedure found.");
    const sources = await Source.find({
      key: { $in: current.spec.sourceKeys },
    }).lean();
    const next = await Plan.create({
      owner: p.owner,
      serviceId: p.serviceId,
      scenario: p.scenario,
      language: p.language,
      goal: p.goal,
      answers: cleanAnswers(current.spec, p.answers),
      checklist: {},
      procedureId: current._id,
      procedureVersion: current.version,
      snapshot: current.spec,
      sourceHashes: Object.fromEntries(
        sources.map((s) => [s.key, hashText(s.excerpt || "")]),
      ),
    });
    res.status(201).json(await planResponse(next));
  });
  app.post("/api/plans/:id/ask", aiLimit, async (req, res) => {
    const b = z
      .object({ question: z.string().min(2).max(1000) })
      .strict()
      .parse(req.body);
    const p = await owned(req);
    const query = redact(b.question);
    const result = await retrieve(query, p.snapshot.sourceKeys);
    const selected = await selectEvidence(query, result.evidence);
    const answer = {
      question: query,
      evidence: selected.evidence,
      method: result.method,
      aiMethod: selected.method,
      warning: result.warning || selected.warning || null,
      createdAt: new Date(),
    };
    await Plan.updateOne(
      { _id: p._id, owner: p.owner },
      { $push: { messages: { $each: [answer], $slice: -30 } } },
    );
    res.json(answer);
  });
  app.post("/api/plans/:id/document-check", aiLimit, async (req, res) => {
    const b = z
      .object({
        documentType: z.string().max(64),
        text: z.string().min(3).max(20000),
        consent: z.literal(true),
        synthetic: z.literal(true),
      })
      .strict()
      .parse(req.body);
    const p = await owned(req);
    const result = matchDocument(
      b.text,
      b.documentType,
      evaluate(p, []).requirements,
    );
    const record = await DocumentCheck.create({
      owner: p.owner,
      planId: p._id,
      documentType: b.documentType,
      synthetic: true,
      suggestedRequirementIds: result.suggestedRequirementIds,
      confidence: result.confidence,
      expiresAt: new Date(Date.now() + 86400000),
    });
    res.json({
      ...result,
      id: String(record._id),
      retention:
        "Raw files and extracted text are not stored. Match metadata expires after 24 hours.",
    });
  });
  app.get("/api/account/export", requireUser, async (req, res) => {
    const plans = await Plan.find({ owner: req.session.owner }).lean();
    res
      .set("Content-Disposition", 'attachment; filename="raasta-account.json"')
      .json({ user: publicUser(req.user), plans, exportedAt: new Date() });
  });
  app.delete("/api/account", requireUser, async (req, res) => {
    const b = z
      .object({
        password: z.string().max(128),
        confirmation: z.literal("DELETE"),
      })
      .strict()
      .parse(req.body);
    const u = await User.findById(req.user._id).select("+passwordHash");
    if (!(await argon2.verify(u.passwordHash, b.password)))
      throw error(400, "Password is incorrect.");
    await Plan.deleteMany({ owner: req.session.owner });
    await DocumentCheck.deleteMany({ owner: req.session.owner });
    await User.deleteOne({ _id: u._id });
    await mongoose.connection
      .collection("sessions")
      .deleteMany({ session: { $regex: `"userId":"${u._id}"` } });
    req.session.destroy(() => {
      res.clearCookie("raasta.sid");
      res.json({ ok: true });
    });
  });
  app.get("/api/admin", requireAdmin, async (req, res) =>
    res.json({
      sources: await Source.find().lean(),
      procedures: await Procedure.find().sort({ key: 1, version: -1 }).lean(),
      audit: await Audit.find().sort({ createdAt: -1 }).limit(30).lean(),
      counts: {
        users: await User.countDocuments(),
        plans: await Plan.countDocuments(),
        chunks: await Chunk.countDocuments(),
      },
    }),
  );
  app.post("/api/admin/sources", requireAdmin, async (req, res) => {
    const b = sourceInput.parse(req.body);
    if (await Source.exists({ key: b.key }))
      throw error(409, "Source key already exists.");
    const s = await Source.create({
      ...b,
      reviewStatus: "draft",
      contentHash: hashText(b.excerpt),
      retrievedAt: new Date(),
    });
    await Audit.create({
      actor: String(req.user._id),
      action: "source-created",
      target: s.key,
    });
    res.status(201).json(s);
  });
  app.put("/api/admin/sources/:key", requireAdmin, async (req, res) => {
    const b = sourceInput
      .extend({ revision: z.number().int().nonnegative() })
      .parse(req.body);
    if (b.key !== req.params.key)
      throw error(422, "Source keys cannot change.");
    const { revision, ...values } = b;
    const s = await Source.findOneAndUpdate(
      { key: b.key, __v: revision },
      {
        $set: {
          ...values,
          reviewStatus: "draft",
          lastVerified: null,
          contentHash: hashText(b.excerpt),
          retrievedAt: new Date(),
        },
        $inc: { __v: 1 },
      },
      { new: true },
    );
    if (!s) throw error(409, "Source changed. Reload before saving.");
    await Audit.create({
      actor: String(req.user._id),
      action: "source-edited-review-reset",
      target: s.key,
    });
    res.json(s);
  });
  app.post("/api/admin/sources/:key/review", requireAdmin, async (req, res) => {
    const b = z
      .object({
        revision: z.number().int().nonnegative(),
        status: z.enum(["reviewed", "draft", "conflict"]),
        note: z.string().min(10).max(2000),
      })
      .strict()
      .parse(req.body);
    const s = await Source.findOne({ key: req.params.key });
    if (!s) throw error(404, "Source not found.");
    if (s.__v !== b.revision)
      throw error(409, "Source changed. Reload before reviewing.");
    if (
      b.status === "reviewed" &&
      (!officialUrl(s.url) || s.excerpt.length < 30)
    )
      throw error(
        422,
        "A reviewed source needs an approved URL and substantive evidence text.",
      );
    s.reviewStatus = b.status;
    s.lastVerified = b.status === "reviewed" ? new Date() : null;
    s.reviewedBy = String(req.user._id);
    s.reviewNote = b.note;
    s.contentHash = hashText(s.excerpt);
    await s.save();
    if (b.status === "reviewed") {
      await indexSource(s, false);
      if (config.vectorEnabled)
        await IndexJob.create({ sourceKey: s.key, contentHash: s.contentHash });
    }
    await Audit.create({
      actor: String(req.user._id),
      action: `source-${b.status}`,
      target: s.key,
      detail: b.note,
    });
    res.json(s);
  });
  app.post("/api/admin/procedures", requireAdmin, async (req, res) => {
    const b = z
      .object({
        serviceId: serviceSchema,
        scenario: z.enum(["new", "renewal", "lost", "damaged", "modification"]),
        spec: specSchema,
      })
      .strict()
      .parse(req.body);
    if (!officialUrl(b.spec.officialUrl))
      throw error(422, "Use an approved official application URL.");
    const key = `${b.serviceId}-${b.scenario}`;
    const last = await Procedure.findOne({ key }).sort({ version: -1 });
    const p = await Procedure.create({
      key,
      serviceId: b.serviceId,
      scenario: b.scenario,
      version: (last?.version || 0) + 1,
      state: "draft",
      spec: b.spec,
      sourceKeys: b.spec.sourceKeys,
    });
    await Audit.create({
      actor: String(req.user._id),
      action: "procedure-version-created",
      target: String(p._id),
    });
    res.status(201).json(p);
  });
  app.post(
    "/api/admin/procedures/:id/publish",
    requireAdmin,
    async (req, res) => {
      if (!mongoose.isValidObjectId(req.params.id))
        throw error(404, "Procedure not found.");
      const p = await Procedure.findById(req.params.id);
      if (!p) throw error(404, "Procedure not found.");
      specSchema.parse(p.spec);
      const sources = await Source.find({
        key: { $in: p.spec.sourceKeys },
      }).lean();
      if (p.spec.educational)
        throw error(
          422,
          "Replace illustrative content and set educational=false before publishing a verified version.",
        );
      if (
        p.spec.sourceKeys.some(
          (k) =>
            !sources.some(
              (s) => s.key === k && sourceIsFresh(s) && officialUrl(s.url),
            ),
        )
      )
        throw error(
          422,
          "All referenced sources must be reviewed and current.",
        );
      p.state = "published";
      await p.save();
      await Audit.create({
        actor: String(req.user._id),
        action: "procedure-published",
        target: String(p._id),
      });
      res.json(p);
    },
  );
  app.use("/api", (req, res) =>
    res.status(404).json({ error: "API route not found." }),
  );
  if (existsSync(path.join(root, "dist", "index.html"))) {
    app.use(
      express.static(path.join(root, "dist"), {
        maxAge: config.production ? "1h" : 0,
      }),
    );
    app.get("/{*path}", (req, res) =>
      res.sendFile(path.join(root, "dist", "index.html")),
    );
  }
  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    if (err instanceof z.ZodError)
      return res.status(422).json({
        error: err.issues
          .map((i) => `${i.path.join(".")}: ${i.message}`)
          .join("; "),
      });
    if (err.code === 11000)
      return res
        .status(409)
        .json({ error: "This record already exists. Reload and try again." });
    if (err.name === "VersionError")
      return res.status(409).json({
        error: "This record changed in another tab. Reload before saving.",
      });
    const status = err.status || 500;
    if (status >= 500)
      console.error(
        JSON.stringify({
          event: "request-error",
          requestId: randomUUID(),
          method: req.method,
          status,
          errorType: err.name,
        }),
      );
    res.status(status).json({
      error:
        status >= 500 ? "Something went wrong. Please try again." : err.message,
    });
  });
  return app;
}
