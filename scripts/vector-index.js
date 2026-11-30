import mongoose from "mongoose";
import { config } from "../server/config.js";
import { Source, Chunk } from "../server/models.js";
import { indexSource } from "../server/retrieval.js";
import { sourceIsFresh } from "../server/engine.js";
if (!config.aiEnabled || !config.aiKey)
  throw new Error(
    "Configure AI_ENABLED and AI_API_KEY before indexing embeddings.",
  );
await mongoose.connect(config.mongo);
try {
  const sources = (await Source.find()).filter((s) => sourceIsFresh(s));
  for (const source of sources) {
    await indexSource(source, true);
    console.log(`Indexed reviewed source: ${source.key}`);
  }
  const first = await Chunk.findOne({ embeddingModel: config.embeddingModel })
    .select("+embedding")
    .lean();
  if (!first?.embedding?.length)
    throw new Error(
      "No embeddings created. Review substantive source evidence first.",
    );
  const existing = await Chunk.collection
    .listSearchIndexes(config.vectorIndex)
    .toArray();
  const definition = {
    fields: [
      {
        type: "vector",
        path: "embedding",
        numDimensions: first.embedding.length,
        similarity: "cosine",
      },
      { type: "filter", path: "sourceKey" },
    ],
  };
  if (existing.length) {
    await Chunk.collection.updateSearchIndex(config.vectorIndex, definition);
    console.log("Search index update requested. Wait for READY in Atlas.");
  } else {
    await Chunk.collection.createSearchIndex({
      name: config.vectorIndex,
      type: "vectorSearch",
      definition,
    });
    console.log(
      "Search index creation requested. Wait for READY in Atlas before enabling VECTOR_ENABLED.",
    );
  }
} finally {
  await mongoose.disconnect();
}
