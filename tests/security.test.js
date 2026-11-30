import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import session from "express-session";
process.env.SESSION_SECRET =
  "test-only-secret-with-more-than-thirty-two-characters";
process.env.NODE_ENV = "test";
process.env.AI_ENABLED = "false";
process.env.VECTOR_ENABLED = "false";
const { createApp } = await import("../server/app.js");
const app = createApp({ testStore: new session.MemoryStore() });
test("Health endpoint reports disconnected MongoDB, never a fake success", async () => {
  const r = await request(app).get("/api/health");
  assert.equal(r.status, 503);
  assert.equal(r.body.database, "disconnected");
});
test("Anonymous session gets an HttpOnly cookie and CSRF token", async () => {
  const r = await request(app).get("/api/auth/session");
  assert.equal(r.status, 200);
  assert.ok(r.body.csrfToken.length >= 32);
  assert.equal(r.body.user, null);
  assert.match(r.headers["set-cookie"][0], /HttpOnly/);
  assert.match(r.headers["set-cookie"][0], /SameSite=Lax/);
});
test("Mutation without CSRF token is rejected before touching the database", async () => {
  const r = await request(app).post("/api/plans").send({});
  assert.equal(r.status, 403);
});
test("Cross-origin mutation with valid CSRF is rejected", async () => {
  const a = request.agent(app);
  const s = await a.get("/api/auth/session");
  const r = await a
    .post("/api/plans")
    .set("x-csrf-token", s.body.csrfToken)
    .set("Origin", "https://attacker.example")
    .send({});
  assert.equal(r.status, 403);
});
test("Guest cannot read administration", async () => {
  const r = await request(app).get("/api/admin");
  assert.equal(r.status, 403);
});
test("Guest cannot export an account", async () => {
  const r = await request(app).get("/api/account/export");
  assert.equal(r.status, 401);
});
test("Malformed plan IDs get a safe 404", async () => {
  const r = await request(app).get("/api/plans/not-an-object-id");
  assert.equal(r.status, 404);
});
test("Validation rejects injected registration role", async () => {
  const a = request.agent(app),
    s = await a.get("/api/auth/session");
  const r = await a
    .post("/api/auth/register")
    .set("x-csrf-token", s.body.csrfToken)
    .send({
      name: "Example",
      email: "example@example.test",
      password: "long-safe-example-password",
      role: "admin",
    });
  assert.equal(r.status, 422);
});
test("Guided intent endpoint works without an AI key", async () => {
  const a = request.agent(app),
    s = await a.get("/api/auth/session");
  const r = await a
    .post("/api/navigate")
    .set("x-csrf-token", s.body.csrfToken)
    .send({ text: "Mera CNIC gum hogya hai" });
  assert.equal(r.status, 200);
  assert.equal(r.body.serviceId, "cnic");
  assert.equal(r.body.method, "rules");
});
test("API responses disable caching and frame embedding", async () => {
  const r = await request(app).get("/api/auth/session");
  assert.equal(r.headers["cache-control"], "no-store");
  assert.match(r.headers["content-security-policy"], /frame-ancestors 'none'/);
  assert.equal(r.headers["x-powered-by"], undefined);
});
after(() => app.locals.sessionStore.clear(() => {}));
