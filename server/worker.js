import mongoose from "mongoose";
import { setTimeout as wait } from "node:timers/promises";
import { config } from "./config.js";
import { IndexJob, Source } from "./models.js";
import { sourceIsFresh } from "./engine.js";
import { indexSource } from "./retrieval.js";
await mongoose.connect(config.mongo, { serverSelectionTimeoutMS: 10000 });
let stopping = false;
process.on("SIGTERM", () => {
  stopping = true;
});
process.on("SIGINT", () => {
  stopping = true;
});
console.log("Evidence indexing worker started.");
while (!stopping) {
  const now = new Date();
  await IndexJob.updateMany(
    { status: "running", leaseUntil: { $lt: now }, attempts: { $gte: 3 } },
    {
      $set: {
        status: "failed",
        error:
          "Worker lease expired after three attempts. Re-review the source to retry.",
      },
    },
  );
  const job = await IndexJob.findOneAndUpdate(
    {
      $or: [
        { status: "pending", runAfter: { $lte: now } },
        { status: "running", leaseUntil: { $lt: now } },
      ],
      attempts: { $lt: 3 },
    },
    {
      $set: { status: "running", leaseUntil: new Date(Date.now() + 120000) },
      $inc: { attempts: 1 },
    },
    { new: true, sort: { createdAt: 1 } },
  );
  if (!job) {
    await wait(1000);
    continue;
  }
  const heartbeat = setInterval(() => {
    IndexJob.updateOne(
      { _id: job._id, status: "running" },
      { $set: { leaseUntil: new Date(Date.now() + 120000) } },
    ).catch(() => {});
  }, 30000);
  heartbeat.unref();
  try {
    const s = await Source.findOne({ key: job.sourceKey });
    if (!s || !sourceIsFresh(s) || s.contentHash !== job.contentHash)
      throw new Error("SOURCE_CHANGED_REVIEW_REQUIRED");
    await indexSource(s, true);
    await IndexJob.updateOne(
      { _id: job._id },
      { $set: { status: "complete", error: null } },
    );
  } catch (e) {
    await IndexJob.updateOne(
      { _id: job._id },
      {
        $set: {
          status: job.attempts >= 3 ? "failed" : "pending",
          runAfter: new Date(Date.now() + 30000),
          error:
            "Indexing failed or source changed. Check AI configuration and source review.",
        },
      },
    );
  } finally {
    clearInterval(heartbeat);
  }
}
await mongoose.disconnect();
