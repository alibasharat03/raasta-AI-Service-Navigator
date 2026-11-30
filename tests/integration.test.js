import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
const enabled = process.env.RUN_DB_TESTS === "1";
let mongo, app, owner, stranger, csrf;
before(async () => {
  if (!enabled) return;
  mongo = await MongoMemoryServer.create();
  process.env.MONGODB_URI = mongo.getUri("raasta-integration");
  process.env.SESSION_SECRET =
    "integration-test-secret-with-more-than-32-characters";
  process.env.NODE_ENV = "test";
  process.env.AI_ENABLED = "false";
  process.env.VECTOR_ENABLED = "false";
  await mongoose.connect(process.env.MONGODB_URI);
  const { seed } = await import("../scripts/seed.js");
  await seed();
  // Test-clock fixture only: never refresh production evidence without human review.
  const { Source } = await import("../server/models.js");
  await Source.updateMany(
    { reviewStatus: "reviewed" },
    { $set: { lastVerified: new Date() } },
  );
  const { createApp } = await import("../server/app.js");
  app = createApp();
  owner = request.agent(app);
  stranger = request.agent(app);
  csrf = (await owner.get("/api/auth/session")).body.csrfToken;
});
test(
  "MongoDB persistence, ownership, guest transfer, revisions, and readiness",
  { skip: !enabled },
  async () => {
    const create = await owner
      .post("/api/plans")
      .set("x-csrf-token", csrf)
      .send({ serviceId: "passport", scenario: "renewal", language: "en" });
    assert.equal(create.status, 201);
    let p = create.body;
    assert.equal((await stranger.get(`/api/plans/${p.id}`)).status, 404);
    const values = {
      citizen: "yes",
      ageGroup: "adult",
      location: "karachi",
      overseas: "no",
      governmentEmployee: "no",
      dualNational: "no",
    };
    while (p.evaluation.nextQuestion) {
      const id = p.evaluation.nextQuestion.id;
      const r = await owner
        .post(`/api/plans/${p.id}/answers`)
        .set("x-csrf-token", csrf)
        .send({ questionId: id, value: values[id], revision: p.revision });
      assert.equal(r.status, 200);
      p = r.body;
    }
    for (const item of p.evaluation.requirements) {
      const r = await owner
        .patch(`/api/plans/${p.id}`)
        .set("x-csrf-token", csrf)
        .send({ requirementId: item.id, checked: true, revision: p.revision });
      assert.equal(r.status, 200);
      p = r.body;
    }
    assert.equal(p.evaluation.ready, true);
    const stale = await owner
      .patch(`/api/plans/${p.id}`)
      .set("x-csrf-token", csrf)
      .send({ language: "ur", revision: 0 });
    assert.equal(stale.status, 409);
    const reg = await owner
      .post("/api/auth/register")
      .set("x-csrf-token", csrf)
      .send({
        name: "Integration Citizen",
        email: "citizen@example.test",
        password: "synthetic-integration-password",
      });
    assert.equal(reg.status, 201);
    csrf = reg.body.csrfToken;
    assert.equal((await owner.get("/api/plans")).body.plans.length, 1);
    const { Plan } = await import("../server/models.js");
    const stored = await Plan.findById(p.id).lean();
    assert.match(stored.owner, /^user:/);
    assert.equal(stored.checklist["valid-identity"], true);
    assert.equal((await owner.get("/api/admin")).status, 403);
  },
);
after(async () => {
  if (!enabled) return;
  await app?.locals.sessionStore.close();
  await mongoose.disconnect();
  await mongo?.stop();
});
