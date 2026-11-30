import { randomBytes } from "node:crypto";
import { mkdir } from "node:fs/promises";
import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import { spawn } from "node:child_process";
// This is an actual local mongod, not an in-memory substitute for MongoDB.
// Its database files are persisted in .local/demo-db. No default user/password.
await mkdir(".local/demo-db", { recursive: true });
const mongo = await MongoMemoryServer.create({
  instance: { dbPath: ".local/demo-db", storageEngine: "wiredTiger" },
});
process.env.MONGODB_URI = mongo.getUri("raasta");
process.env.SESSION_SECRET ||= randomBytes(40).toString("hex");
process.env.APP_ORIGIN = "http://localhost:5173";
process.env.NODE_ENV = "development";
const { seed } = await import("./seed.js");
await mongoose.connect(process.env.MONGODB_URI);
await seed();
await mongoose.disconnect();
const child = spawn(
  process.platform === "win32" ? "npm.cmd" : "npm",
  ["run", "dev"],
  { stdio: "inherit", env: process.env },
);
let closed = false;
async function stop() {
  if (closed) return;
  closed = true;
  child.kill("SIGTERM");
  await mongo.stop({ doCleanup: false });
}
process.on("SIGINT", () => stop().then(() => process.exit(0)));
process.on("SIGTERM", () => stop().then(() => process.exit(0)));
child.on("exit", async (code) => {
  await stop();
  process.exit(code || 0);
});
