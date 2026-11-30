import "dotenv/config";
export const config = {
  port: Number(process.env.PORT || 4000),
  origin: process.env.APP_ORIGIN || "http://localhost:5173",
  mongo: process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/raasta",
  production: process.env.NODE_ENV === "production",
  secret: process.env.SESSION_SECRET,
  aiEnabled: process.env.AI_ENABLED === "true",
  vectorEnabled: process.env.VECTOR_ENABLED === "true",
  aiKey: process.env.AI_API_KEY || "",
  aiBase:
    process.env.AI_BASE_URL ||
    "https://dashscope-intl.aliyuncs.com/compatible-mode/v1",
  aiModel: process.env.AI_MODEL || "qwen-plus",
  embeddingModel: process.env.EMBEDDING_MODEL || "text-embedding-v3",
  vectorIndex: process.env.VECTOR_INDEX || "knowledge_vector",
  maxAgeDays: Number(process.env.SOURCE_MAX_AGE_DAYS || 90),
};
export function validateConfig() {
  if (
    !config.secret ||
    config.secret.length < 32 ||
    config.secret.startsWith("replace-with-")
  )
    throw new Error(
      "Set SESSION_SECRET to at least 32 random characters. See .env.example.",
    );
  if (config.production && !config.origin.startsWith("https://"))
    throw new Error("APP_ORIGIN must use HTTPS in production.");
  if (config.aiEnabled && !config.aiKey)
    throw new Error("AI_ENABLED requires AI_API_KEY.");
  if (config.vectorEnabled && !config.aiEnabled)
    throw new Error(
      "VECTOR_ENABLED requires AI_ENABLED and an AI key for query embeddings.",
    );
}
