import { createHash } from "node:crypto";
import { Chunk, Source } from "./models.js";
import { sourceIsFresh } from "./engine.js";
import { embedding } from "./ai.js";
import { config } from "./config.js";
export const officialHosts = new Set([
  "www.nadra.gov.pk",
  "nadra.gov.pk",
  "id.nadra.gov.pk",
  "www.dgip.gov.pk",
  "dgip.gov.pk",
  "onlinemrp.dgip.gov.pk",
  "commissionerkarachi.gos.pk",
  "dcsouthkarachi.gos.pk",
  "www.dcsouthkarachi.gos.pk",
  "dcmalir.sindh.gov.pk",
]);
export function officialUrl(url) {
  try {
    const u = new URL(url);
    return (
      u.protocol === "https:" &&
      officialHosts.has(u.hostname) &&
      !u.username &&
      !u.password &&
      (!u.port || u.port === "443")
    );
  } catch {
    return false;
  }
}
export const hashText = (text) =>
  createHash("sha256").update(text).digest("hex");
export function chunkText(text) {
  const words = text.replace(/\s+/g, " ").trim().split(" ");
  const chunks = [];
  for (let i = 0; i < words.length; i += 180) {
    const chunk = words.slice(i, i + 220).join(" ");
    if (chunk.trim()) chunks.push(chunk);
    if (i + 220 >= words.length) break;
  }
  return chunks;
}
export async function indexSource(
  source,
  useEmbeddings = config.vectorEnabled,
) {
  const docs = [];
  for (const [order, text] of chunkText(source.excerpt || "").entries())
    docs.push({
      sourceKey: source.key,
      serviceIds: source.serviceIds,
      text,
      order,
      contentHash: hashText(source.excerpt),
      ...(useEmbeddings
        ? {
            embedding: await embedding(text),
            embeddingModel: config.embeddingModel,
          }
        : {}),
    });
  // New chunks are prepared before replacing old ones. Retrieval filters contentHash.
  await Chunk.deleteMany({ sourceKey: source.key });
  if (docs.length) await Chunk.insertMany(docs);
  return docs.length;
}
export async function retrieve(query, sourceKeys) {
  const sources = (
    await Source.find({ key: { $in: sourceKeys } }).lean()
  ).filter((s) => sourceIsFresh(s) && officialUrl(s.url));
  if (!sources.length) return { evidence: [], method: "no-reviewed-evidence" };
  const keys = sources.map((s) => s.key);
  let chunks,
    method = "keyword";
  if (config.vectorEnabled) {
    try {
      const vector = await embedding(query);
      chunks = await Chunk.aggregate([
        {
          $vectorSearch: {
            index: config.vectorIndex,
            path: "embedding",
            queryVector: vector,
            numCandidates: 60,
            limit: 6,
            filter: { sourceKey: { $in: keys } },
          },
        },
        { $project: { embedding: 0 } },
      ]);
      method = "vector";
    } catch {
      return {
        evidence: [],
        method: "vector-unavailable",
        warning:
          "Vector retrieval is unavailable. Use your published checklist or try again later.",
      };
    }
  } else {
    const candidates = await Chunk.find({ sourceKey: { $in: keys } })
      .limit(500)
      .lean();
    const tokens = [
      ...new Set(
        query
          .toLowerCase()
          .split(/[^\p{L}\p{N}]+/u)
          .filter((t) => t.length > 2),
      ),
    ];
    chunks = candidates
      .map((c) => ({
        ...c,
        score: tokens.filter((t) => c.text.toLowerCase().includes(t)).length,
      }))
      .filter((c) => c.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 3);
  }
  const evidence = chunks
    .filter(
      (c) =>
        c.contentHash ===
        hashText(sources.find((s) => s.key === c.sourceKey)?.excerpt || ""),
    )
    .map((c) => ({
      id: String(c._id),
      sourceKey: c.sourceKey,
      text: c.text,
      source: sources.find((s) => s.key === c.sourceKey),
    }));
  return { evidence, method };
}
