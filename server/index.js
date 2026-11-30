import mongoose from "mongoose";
import { config, validateConfig } from "./config.js";
import { createApp } from "./app.js";
import { User, Procedure, Source, Office } from "./models.js";
validateConfig();
mongoose.set("bufferCommands", false);
await mongoose.connect(config.mongo, { serverSelectionTimeoutMS: 10000 });
await Promise.all([
  User.init(),
  Procedure.init(),
  Source.init(),
  Office.init(),
]);
const app = createApp();
const server = app.listen(config.port, "0.0.0.0", () =>
  console.log(`Raasta API listening on port ${config.port}`),
);
server.requestTimeout = 30000;
server.headersTimeout = 35000;
let closing = false;
async function shutdown() {
  if (closing) return;
  closing = true;
  server.close(async () => {
    await app.locals.sessionStore.close();
    await mongoose.disconnect();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10000).unref();
}
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
