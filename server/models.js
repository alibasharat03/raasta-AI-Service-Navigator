import mongoose from "mongoose";
const { Schema } = mongoose;
const opts = {
  timestamps: true,
  versionKey: "__v",
  optimisticConcurrency: true,
};
const model = (name, schema) =>
  mongoose.models[name] || mongoose.model(name, schema);
const userSchema = new Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true, lowercase: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ["citizen", "admin"], default: "citizen" },
  },
  opts,
);
export const User = model("User", userSchema);
export const Source = model(
  "Source",
  new Schema(
    {
      key: { type: String, unique: true, required: true },
      title: String,
      url: String,
      serviceIds: [String],
      excerpt: String,
      reviewStatus: {
        type: String,
        enum: ["draft", "reviewed", "conflict"],
        default: "draft",
      },
      retrievedAt: Date,
      lastVerified: Date,
      reviewedBy: String,
      reviewNote: String,
      contentHash: String,
    },
    opts,
  ),
);
const procSchema = new Schema(
  {
    key: { type: String, required: true },
    serviceId: { type: String, required: true },
    scenario: { type: String, required: true },
    version: { type: Number, required: true },
    state: { type: String, enum: ["draft", "published"], default: "draft" },
    spec: { type: Schema.Types.Mixed, required: true },
    sourceKeys: [String],
  },
  opts,
);
procSchema.index({ key: 1, version: 1 }, { unique: true });
procSchema.index({ serviceId: 1, scenario: 1, state: 1, version: -1 });
export const Procedure = model("Procedure", procSchema);
const planSchema = new Schema(
  {
    owner: { type: String, required: true, index: true },
    serviceId: String,
    scenario: String,
    language: { type: String, enum: ["en", "ur", "roman"], default: "en" },
    goal: String,
    answers: { type: Schema.Types.Mixed, default: {} },
    checklist: { type: Schema.Types.Mixed, default: {} },
    completedSteps: { type: [String], default: [] },
    procedureId: Schema.Types.ObjectId,
    procedureVersion: Number,
    snapshot: Schema.Types.Mixed,
    sourceHashes: { type: Schema.Types.Mixed, default: {} },
    messages: { type: [Schema.Types.Mixed], default: [] },
    revision: { type: Number, default: 0 },
  },
  opts,
);
export const Plan = model("Plan", planSchema);
export const Office = model(
  "Office",
  new Schema(
    {
      key: { type: String, unique: true },
      name: String,
      city: String,
      serviceIds: [String],
      sourceKey: String,
      officialUrl: String,
      note: String,
    },
    opts,
  ),
);
const chunkSchema = new Schema(
  {
    sourceKey: { type: String, required: true, index: true },
    serviceIds: [String],
    text: String,
    embedding: { type: [Number], select: false },
    embeddingModel: String,
    contentHash: String,
    order: Number,
  },
  opts,
);
chunkSchema.index({ text: "text" });
export const Chunk = model("Chunk", chunkSchema);
const checkSchema = new Schema(
  {
    owner: { type: String, index: true },
    planId: Schema.Types.ObjectId,
    documentType: String,
    suggestedRequirementIds: [String],
    confidence: String,
    synthetic: Boolean,
    expiresAt: { type: Date, index: { expires: 0 } },
  },
  opts,
);
export const DocumentCheck = model("DocumentCheck", checkSchema);
export const IndexJob = model(
  "IndexJob",
  new Schema(
    {
      sourceKey: String,
      contentHash: String,
      status: {
        type: String,
        enum: ["pending", "running", "complete", "failed"],
        default: "pending",
      },
      attempts: { type: Number, default: 0 },
      leaseUntil: Date,
      runAfter: { type: Date, default: Date.now },
      error: String,
    },
    opts,
  ),
);
export const Audit = model(
  "Audit",
  new Schema(
    { actor: String, action: String, target: String, detail: String },
    opts,
  ),
);
