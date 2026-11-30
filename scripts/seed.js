import mongoose from "mongoose";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { config } from "../server/config.js";
import { Source, Procedure, Chunk, Office } from "../server/models.js";
import { sourceSeeds, procedureSeeds } from "../server/data/catalog.js";
import { specSchema } from "../server/validation.js";
import { hashText, indexSource } from "../server/retrieval.js";
export async function seed() {
  const offices = [
    {
      key: "rpo-awami-markaz",
      name: "Regional Passport Office — Awami Markaz",
      city: "karachi",
      serviceIds: ["passport"],
      sourceKey: "dgip-adult",
      officialUrl: "https://dgip.gov.pk/passport/ordinary-passport.php",
      note: "Listed on the DGI&P page. Confirm the exact address, appointment arrangements and current hours with the department.",
    },
    {
      key: "dc-karachi-south",
      name: "Deputy Commissioner — Karachi South",
      city: "karachi",
      serviceIds: ["domicile"],
      sourceKey: "karachi-domicile",
      officialUrl: "https://commissionerkarachi.gos.pk/dc-office",
      note: "District-directory link only. Domicile requirements and appointment arrangements still need direct confirmation.",
    },
  ];
  for (const office of offices)
    await Office.updateOne(
      { key: office.key },
      { $setOnInsert: office },
      { upsert: true },
    );
  for (const seed of sourceSeeds) {
    const s = await Source.findOneAndUpdate(
      { key: seed.key },
      { $setOnInsert: { ...seed, contentHash: hashText(seed.excerpt || "") } },
      { upsert: true, new: true },
    );
    if (s.excerpt && !(await Chunk.exists({ sourceKey: s.key })))
      await indexSource(s, false);
  }
  for (const seed of procedureSeeds) {
    specSchema.parse(seed.spec);
    await Procedure.updateOne(
      { key: seed.key, version: seed.version },
      { $setOnInsert: seed },
      { upsert: true },
    );
  }
}
if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  await mongoose.connect(config.mongo);
  try {
    await seed();
    console.log(
      "Seed complete. Existing records preserved. CNIC and domicile remain illustrative until reviewed.",
    );
  } finally {
    await mongoose.disconnect();
  }
}
